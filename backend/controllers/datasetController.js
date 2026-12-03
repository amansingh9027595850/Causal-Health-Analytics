const fs = require('fs');
const path = require('path');
const XLSX = require('xlsx');
const Dataset = require('../models/Dataset');
const Analysis = require('../models/Analysis');
const { profileDatasetRemote } = require('../services/analysisClient');
const { readDatasetRows, computeBasicProfileInNode } = require('../services/datasetParser');
const { ensureSampleDatasetsForUser } = require('../utils/seedData');
const { logActivity } = require('../utils/activityLogger');

const canAccessDataset = (dataset, user) =>
  dataset.userId.toString() === user._id.toString() || user.role === 'admin';

exports.uploadDataset = async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'Please attach a CSV or Excel dataset file.' });
    }

    let filePath = req.file.path;
    let ext = path.extname(req.file.originalname).toLowerCase().replace('.', '');
    const datasetName = (req.body.datasetName || path.basename(req.file.originalname, `.${ext}`)).trim();
    const description = (req.body.description || '').trim();

    if (ext === 'xls') {
      const wb = XLSX.readFile(filePath, { cellDates: true });
      const xlsxPath = filePath.replace(/\.xls$/i, '.xlsx');
      XLSX.writeFile(wb, xlsxPath, { bookType: 'xlsx' });
      fs.unlinkSync(filePath);
      filePath = xlsxPath;
      ext = 'xlsx';
    }

    let profile;
    try {
      profile = await profileDatasetRemote(filePath, ext);
    } catch {
      profile = computeBasicProfileInNode(filePath);
    }

    if (!profile || profile.recordCount === 0 || profile.columnCount === 0) {
      if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
      return res.status(400).json({ success: false, message: 'Uploaded file contains no valid tabular data.' });
    }

    const dataset = await Dataset.create({
      userId: req.user._id,
      datasetName,
      description,
      fileName: req.file.originalname,
      fileType: ext,
      fileSize: req.file.size,
      columnNames: profile.columnNames,
      columnProfiles: profile.columns,
      recordCount: profile.recordCount,
      totalMissingCells: profile.totalMissingCells || 0,
      completenessPct: profile.completenessPct ?? 100,
      storageReference: filePath,
      isSample: false,
    });

    await logActivity({
      userId: req.user._id,
      userEmail: req.user.email,
      action: 'DATASET_UPLOADED',
      category: 'dataset',
      details: `Uploaded '${datasetName}' (${profile.recordCount} rows, ${profile.columnCount} columns).`,
      metadata: { datasetId: dataset._id },
      req,
    });

    res.status(201).json({
      success: true,
      message: 'Dataset uploaded and profiled successfully.',
      dataset,
    });
  } catch (err) {
    if (req.file && fs.existsSync(req.file.path)) {
      fs.unlinkSync(req.file.path);
    }
    next(err);
  }
};

exports.getDatasets = async (req, res, next) => {
  try {
    const { search = '', fileType = '' } = req.query;
    const query = { userId: req.user._id };

    if (fileType && ['csv', 'xlsx', 'xls'].includes(fileType)) {
      query.fileType = fileType;
    }
    if (search.trim()) {
      const regex = new RegExp(search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      query.$or = [{ datasetName: regex }, { fileName: regex }, { description: regex }];
    }

    const datasets = await Dataset.find(query).sort({ uploadDate: -1 });
    res.json({ success: true, datasets });
  } catch (err) {
    next(err);
  }
};

exports.loadSampleDatasets = async (req, res, next) => {
  try {
    const samples = await ensureSampleDatasetsForUser(req.user._id);

    // Try refreshing profiles via Python microservice if running
    for (const ds of samples) {
      try {
        const deepProfile = await profileDatasetRemote(ds.storageReference, ds.fileType);
        ds.columnNames = deepProfile.columnNames;
        ds.columnProfiles = deepProfile.columns;
        ds.recordCount = deepProfile.recordCount;
        ds.totalMissingCells = deepProfile.totalMissingCells;
        ds.completenessPct = deepProfile.completenessPct;
        await ds.save();
      } catch {
        // Keep Node-computed profile if Python service is offline
      }
    }

    await logActivity({
      userId: req.user._id,
      userEmail: req.user.email,
      action: 'SAMPLE_DATASETS_LOADED',
      category: 'dataset',
      details: 'Loaded synthetic healthcare demonstration datasets.',
      req,
    });

    res.json({
      success: true,
      message: 'Synthetic healthcare datasets ready.',
      datasets: samples,
    });
  } catch (err) {
    next(err);
  }
};

exports.getDatasetById = async (req, res, next) => {
  try {
    const dataset = await Dataset.findById(req.params.id);
    if (!dataset) {
      return res.status(404).json({ success: false, message: 'Dataset not found.' });
    }
    if (!canAccessDataset(dataset, req.user)) {
      return res.status(403).json({ success: false, message: 'Unauthorized access to this dataset.' });
    }
    res.json({ success: true, dataset });
  } catch (err) {
    next(err);
  }
};

exports.previewDataset = async (req, res, next) => {
  try {
    const dataset = await Dataset.findById(req.params.id);
    if (!dataset) {
      return res.status(404).json({ success: false, message: 'Dataset not found.' });
    }
    if (!canAccessDataset(dataset, req.user)) {
      return res.status(403).json({ success: false, message: 'Unauthorized access to this dataset.' });
    }

    const page = Math.max(1, Number(req.query.page || 1));
    const limit = Math.min(100, Math.max(5, Number(req.query.limit || 20)));
    const search = (req.query.search || '').trim().toLowerCase();
    const filterCol = (req.query.filterCol || '').trim();
    const filterVal = (req.query.filterVal || '').trim().toLowerCase();

    const { columns, rows } = readDatasetRows(dataset.storageReference);

    let filtered = rows;
    if (filterCol && filterVal !== '') {
      filtered = filtered.filter((r) => String(r[filterCol] ?? '').toLowerCase().includes(filterVal));
    }
    if (search) {
      filtered = filtered.filter((r) =>
        columns.some((c) => String(r[c] ?? '').toLowerCase().includes(search))
      );
    }

    const totalFiltered = filtered.length;
    const start = (page - 1) * limit;
    const pagedRows = filtered.slice(start, start + limit);

    res.json({
      success: true,
      columns,
      rows: pagedRows,
      pagination: {
        page,
        limit,
        totalRows: totalFiltered,
        totalPages: Math.max(1, Math.ceil(totalFiltered / limit)),
      },
    });
  } catch (err) {
    next(err);
  }
};

exports.updateVariableMapping = async (req, res, next) => {
  try {
    const dataset = await Dataset.findById(req.params.id);
    if (!dataset) {
      return res.status(404).json({ success: false, message: 'Dataset not found.' });
    }
    if (!canAccessDataset(dataset, req.user)) {
      return res.status(403).json({ success: false, message: 'Unauthorized access to this dataset.' });
    }

    const { treatmentVariable = '', outcomeVariable = '', confounders = [], patientIdColumn = '', timeVariable = '' } =
      req.body;

    dataset.variableMapping = {
      treatmentVariable,
      outcomeVariable,
      confounders: Array.isArray(confounders) ? confounders : [],
      patientIdColumn,
      timeVariable,
    };
    await dataset.save();

    res.json({
      success: true,
      message: 'Variable roles saved for this dataset.',
      dataset,
    });
  } catch (err) {
    next(err);
  }
};

exports.downloadDataset = async (req, res, next) => {
  try {
    const dataset = await Dataset.findById(req.params.id);
    if (!dataset) {
      return res.status(404).json({ success: false, message: 'Dataset not found.' });
    }
    if (!canAccessDataset(dataset, req.user)) {
      return res.status(403).json({ success: false, message: 'Unauthorized access to this dataset.' });
    }
    if (!fs.existsSync(dataset.storageReference)) {
      return res.status(404).json({ success: false, message: 'Dataset file missing from storage.' });
    }

    res.download(dataset.storageReference, dataset.fileName);
  } catch (err) {
    next(err);
  }
};

exports.deleteDataset = async (req, res, next) => {
  try {
    const dataset = await Dataset.findById(req.params.id);
    if (!dataset) {
      return res.status(404).json({ success: false, message: 'Dataset not found.' });
    }
    if (!canAccessDataset(dataset, req.user)) {
      return res.status(403).json({ success: false, message: 'Unauthorized access to delete this dataset.' });
    }

    const sampleRoot = path.resolve(__dirname, '..', 'sample_data');
    const resolvedStorage = path.resolve(dataset.storageReference);
    if (!dataset.isSample && !resolvedStorage.startsWith(sampleRoot) && fs.existsSync(resolvedStorage)) {
      fs.unlinkSync(resolvedStorage);
    }

    await Analysis.deleteMany({ datasetId: dataset._id });
    await Dataset.deleteOne({ _id: dataset._id });

    await logActivity({
      userId: req.user._id,
      userEmail: req.user.email,
      action: 'DATASET_DELETED',
      category: 'dataset',
      details: `Deleted dataset '${dataset.datasetName}'.`,
      req,
    });

    res.json({ success: true, message: 'Dataset and its associated analyses deleted.' });
  } catch (err) {
    next(err);
  }
};
