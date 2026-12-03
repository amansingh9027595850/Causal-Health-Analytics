const Dataset = require('../models/Dataset');
const Analysis = require('../models/Analysis');
const {
  runCausalAnalysisRemote,
  fetchReportBuffer,
  isRemoteAnalysisService,
} = require('../services/analysisClient');
const { readDatasetBuffer } = require('../services/fileStorage');
const { logActivity } = require('../utils/activityLogger');

const canAccess = (doc, user) => doc.userId.toString() === user._id.toString() || user.role === 'admin';

exports.runAnalysis = async (req, res, next) => {
  try {
    const {
      datasetId,
      treatmentVariable,
      outcomeVariable,
      confounders,
      method,
      parameters = {},
      timeVariable = null,
      patientIdColumn = null,
    } = req.body;

    const dataset = await Dataset.findById(datasetId);
    if (!dataset) {
      return res.status(404).json({ success: false, message: 'Selected dataset was not found.' });
    }
    if (!canAccess(dataset, req.user)) {
      return res.status(403).json({ success: false, message: 'Unauthorized access to this dataset.' });
    }

    const start = Date.now();
    const useRemote = isRemoteAnalysisService() || dataset.storageType === 'gridfs';
    const fileBuffer = useRemote ? await readDatasetBuffer(dataset) : null;

    const results = await runCausalAnalysisRemote({
      filePath: useRemote ? null : dataset.storageReference,
      fileType: dataset.fileType,
      fileContentBase64: fileBuffer ? fileBuffer.toString('base64') : null,
      treatmentVariable,
      outcomeVariable,
      confounders,
      method,
      parameters,
      timeVariable: timeVariable || null,
      unitVariable: patientIdColumn || null,
    });
    const executionTimeMs = Date.now() - start;

    const analysis = await Analysis.create({
      userId: req.user._id,
      datasetId: dataset._id,
      datasetName: dataset.datasetName,
      treatmentVariable,
      outcomeVariable,
      confounders,
      timeVariable: timeVariable || null,
      patientIdColumn: patientIdColumn || null,
      method,
      parameters,
      results,
      status: 'completed',
      executionTimeMs,
    });

    await logActivity({
      userId: req.user._id,
      userEmail: req.user.email,
      action: 'ANALYSIS_EXECUTED',
      category: 'analysis',
      details: `Ran ${method.toUpperCase()} on '${dataset.datasetName}' (${treatmentVariable} -> ${outcomeVariable}).`,
      metadata: { analysisId: analysis._id, method },
      req,
    });

    res.status(201).json({
      success: true,
      message: 'Causal inference analysis completed successfully.',
      analysis,
    });
  } catch (err) {
    next(err);
  }
};

exports.getAnalyses = async (req, res, next) => {
  try {
    const { datasetId = '', method = '' } = req.query;
    const query = { userId: req.user._id };
    if (datasetId) query.datasetId = datasetId;
    if (method) query.method = method;

    const analyses = await Analysis.find(query).sort({ createdAt: -1 });
    res.json({ success: true, analyses });
  } catch (err) {
    next(err);
  }
};

exports.getAnalysisById = async (req, res, next) => {
  try {
    const analysis = await Analysis.findById(req.params.id);
    if (!analysis) {
      return res.status(404).json({ success: false, message: 'Analysis record not found.' });
    }
    if (!canAccess(analysis, req.user)) {
      return res.status(403).json({ success: false, message: 'Unauthorized access to this analysis.' });
    }
    res.json({ success: true, analysis });
  } catch (err) {
    next(err);
  }
};

exports.deleteAnalysis = async (req, res, next) => {
  try {
    const analysis = await Analysis.findById(req.params.id);
    if (!analysis) {
      return res.status(404).json({ success: false, message: 'Analysis record not found.' });
    }
    if (!canAccess(analysis, req.user)) {
      return res.status(403).json({ success: false, message: 'Unauthorized access to delete this analysis.' });
    }

    await Analysis.deleteOne({ _id: analysis._id });

    await logActivity({
      userId: req.user._id,
      userEmail: req.user.email,
      action: 'ANALYSIS_DELETED',
      category: 'analysis',
      details: `Deleted ${analysis.method} analysis on '${analysis.datasetName}'.`,
      req,
    });

    res.json({ success: true, message: 'Analysis record deleted.' });
  } catch (err) {
    next(err);
  }
};

exports.exportReport = async (req, res, next) => {
  try {
    const format = req.params.format === 'pdf' ? 'pdf' : 'csv';
    const analysis = await Analysis.findById(req.params.id);
    if (!analysis) {
      return res.status(404).json({ success: false, message: 'Analysis record not found.' });
    }
    if (!canAccess(analysis, req.user)) {
      return res.status(403).json({ success: false, message: 'Unauthorized access to export this report.' });
    }

    const payload = {
      datasetName: analysis.datasetName,
      treatmentVariable: analysis.treatmentVariable,
      outcomeVariable: analysis.outcomeVariable,
      confounders: analysis.confounders,
      method: analysis.method,
      ...analysis.results,
    };

    const buffer = await fetchReportBuffer(format, payload);
    const filename = `causal_${analysis.method}_${analysis._id}.${format}`;

    res.setHeader('Content-Type', format === 'pdf' ? 'application/pdf' : 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(buffer);
  } catch (err) {
    next(err);
  }
};
