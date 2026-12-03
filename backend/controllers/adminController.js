const fs = require('fs');
const path = require('path');
const User = require('../models/User');
const Dataset = require('../models/Dataset');
const Analysis = require('../models/Analysis');
const ActivityLog = require('../models/ActivityLog');
const ResearchResource = require('../models/ResearchResource');
const SystemSetting = require('../models/SystemSetting');
const { checkAnalysisHealth } = require('../services/analysisClient');
const { ensureSampleDatasetsForUser } = require('../utils/seedData');
const { logActivity } = require('../utils/activityLogger');

exports.getAdminDashboard = async (_req, res, next) => {
  try {
    const [
      totalUsers,
      activeUsers,
      verifiedUsers,
      totalDatasets,
      totalAnalyses,
      recentRegistrations,
      recentActivities,
      methodAgg,
      pyHealth,
    ] = await Promise.all([
      User.countDocuments(),
      User.countDocuments({ isActive: true }),
      User.countDocuments({ isVerified: true }),
      Dataset.countDocuments(),
      Analysis.countDocuments(),
      User.find().select('-passwordHash').sort({ createdAt: -1 }).limit(6),
      ActivityLog.find().sort({ createdAt: -1 }).limit(12),
      Analysis.aggregate([{ $group: { _id: '$method', count: { $sum: 1 } } }]),
      checkAnalysisHealth(),
    ]);

    res.json({
      success: true,
      stats: {
        totalUsers,
        activeUsers,
        verifiedUsers,
        totalDatasets,
        totalAnalyses,
        recentRegistrations,
        recentActivities,
        analysesByMethod: methodAgg.map((m) => ({
          method: m._id.replace('_', ' ').toUpperCase(),
          count: m.count,
        })),
        pythonServiceStatus: pyHealth ? 'online' : 'offline',
      },
    });
  } catch (err) {
    next(err);
  }
};

exports.getAllUsers = async (req, res, next) => {
  try {
    const { search = '', role = '', status = '' } = req.query;
    const query = {};
    if (role && ['user', 'admin'].includes(role)) query.role = role;
    if (status === 'active') query.isActive = true;
    if (status === 'inactive') query.isActive = false;
    if (search.trim()) {
      const regex = new RegExp(search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      query.$or = [{ fullName: regex }, { email: regex }, { institution: regex }];
    }

    const users = await User.find(query).select('-passwordHash').sort({ createdAt: -1 });
    res.json({ success: true, users });
  } catch (err) {
    next(err);
  }
};

exports.getUserActivity = async (req, res, next) => {
  try {
    const [user, datasetsCount, analysesCount, logs] = await Promise.all([
      User.findById(req.params.id).select('-passwordHash'),
      Dataset.countDocuments({ userId: req.params.id }),
      Analysis.countDocuments({ userId: req.params.id }),
      ActivityLog.find({ userId: req.params.id }).sort({ createdAt: -1 }).limit(25),
    ]);

    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    res.json({
      success: true,
      user,
      counts: { datasetsCount, analysesCount },
      logs,
    });
  } catch (err) {
    next(err);
  }
};

exports.updateUser = async (req, res, next) => {
  try {
    const target = await User.findById(req.params.id).select('-passwordHash');
    if (!target) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    const isSelf = target._id.toString() === req.user._id.toString();
    const { isActive, role, isVerified } = req.body;

    if (isSelf && (isActive === false || (role && role !== 'admin'))) {
      return res.status(400).json({
        success: false,
        message: 'Administrators cannot deactivate or demote their own account.',
      });
    }

    if (typeof isActive === 'boolean') target.isActive = isActive;
    if (typeof isVerified === 'boolean') target.isVerified = isVerified;
    if (role && ['user', 'admin'].includes(role)) target.role = role;

    await target.save();

    await logActivity({
      userId: req.user._id,
      userEmail: req.user.email,
      action: 'ADMIN_USER_UPDATED',
      category: 'admin',
      details: `Updated user ${target.email} (role=${target.role}, isActive=${target.isActive}).`,
      metadata: { targetUserId: target._id },
      req,
    });

    res.json({ success: true, message: 'User updated successfully.', user: target });
  } catch (err) {
    next(err);
  }
};

exports.deleteUser = async (req, res, next) => {
  try {
    const target = await User.findById(req.params.id);
    if (!target) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }
    if (target._id.toString() === req.user._id.toString()) {
      return res.status(400).json({ success: false, message: 'You cannot delete your own administrator account.' });
    }

    const userDatasets = await Dataset.find({ userId: target._id });
    const sampleRoot = path.resolve(__dirname, '..', 'sample_data');
    for (const ds of userDatasets) {
      const resolved = path.resolve(ds.storageReference);
      if (!ds.isSample && !resolved.startsWith(sampleRoot) && fs.existsSync(resolved)) {
        fs.unlinkSync(resolved);
      }
    }

    await Promise.all([
      Dataset.deleteMany({ userId: target._id }),
      Analysis.deleteMany({ userId: target._id }),
      User.deleteOne({ _id: target._id }),
    ]);

    await logActivity({
      userId: req.user._id,
      userEmail: req.user.email,
      action: 'ADMIN_USER_DELETED',
      category: 'admin',
      details: `Deleted user account ${target.email} and associated data.`,
      req,
    });

    res.json({ success: true, message: 'User and associated records deleted.' });
  } catch (err) {
    next(err);
  }
};

exports.getAllDatasets = async (req, res, next) => {
  try {
    const { search = '' } = req.query;
    const query = {};
    if (search.trim()) {
      const regex = new RegExp(search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      query.$or = [{ datasetName: regex }, { fileName: regex }];
    }
    const datasets = await Dataset.find(query)
      .populate('userId', 'fullName email')
      .sort({ uploadDate: -1 });
    res.json({ success: true, datasets });
  } catch (err) {
    next(err);
  }
};

exports.deleteDatasetAdmin = async (req, res, next) => {
  try {
    const dataset = await Dataset.findById(req.params.id);
    if (!dataset) {
      return res.status(404).json({ success: false, message: 'Dataset not found.' });
    }

    const sampleRoot = path.resolve(__dirname, '..', 'sample_data');
    const resolved = path.resolve(dataset.storageReference);
    if (!dataset.isSample && !resolved.startsWith(sampleRoot) && fs.existsSync(resolved)) {
      fs.unlinkSync(resolved);
    }

    await Analysis.deleteMany({ datasetId: dataset._id });
    await Dataset.deleteOne({ _id: dataset._id });

    await logActivity({
      userId: req.user._id,
      userEmail: req.user.email,
      action: 'ADMIN_DATASET_DELETED',
      category: 'admin',
      details: `Admin deleted dataset '${dataset.datasetName}'.`,
      req,
    });

    res.json({ success: true, message: 'Dataset removed by administrator.' });
  } catch (err) {
    next(err);
  }
};

exports.seedSampleDatasetsAdmin = async (req, res, next) => {
  try {
    const samples = await ensureSampleDatasetsForUser(req.user._id);
    await logActivity({
      userId: req.user._id,
      userEmail: req.user.email,
      action: 'ADMIN_SAMPLE_SEEDED',
      category: 'admin',
      details: 'Ensured synthetic sample healthcare datasets are initialized.',
      req,
    });
    res.json({ success: true, message: 'Sample datasets refreshed.', datasets: samples });
  } catch (err) {
    next(err);
  }
};

exports.getAllAnalyses = async (req, res, next) => {
  try {
    const { method = '' } = req.query;
    const query = method ? { method } : {};
    const analyses = await Analysis.find(query)
      .populate('userId', 'fullName email')
      .sort({ createdAt: -1 })
      .limit(100);
    res.json({ success: true, analyses });
  } catch (err) {
    next(err);
  }
};

exports.deleteAnalysisAdmin = async (req, res, next) => {
  try {
    const analysis = await Analysis.findById(req.params.id);
    if (!analysis) {
      return res.status(404).json({ success: false, message: 'Analysis not found.' });
    }
    await Analysis.deleteOne({ _id: analysis._id });
    await logActivity({
      userId: req.user._id,
      userEmail: req.user.email,
      action: 'ADMIN_ANALYSIS_DELETED',
      category: 'admin',
      details: `Admin deleted ${analysis.method} analysis on '${analysis.datasetName}'.`,
      req,
    });
    res.json({ success: true, message: 'Analysis deleted by administrator.' });
  } catch (err) {
    next(err);
  }
};

exports.getActivityLogs = async (req, res, next) => {
  try {
    const { category = '', search = '' } = req.query;
    const query = {};
    if (category) query.category = category;
    if (search.trim()) {
      const regex = new RegExp(search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      query.$or = [{ action: regex }, { details: regex }, { userEmail: regex }];
    }

    const logs = await ActivityLog.find(query).sort({ createdAt: -1 }).limit(150);
    res.json({ success: true, logs });
  } catch (err) {
    next(err);
  }
};

exports.createResource = async (req, res, next) => {
  try {
    const resource = await ResearchResource.create({
      ...req.body,
      createdBy: req.user._id,
    });
    await logActivity({
      userId: req.user._id,
      userEmail: req.user.email,
      action: 'ADMIN_RESOURCE_CREATED',
      category: 'admin',
      details: `Created research resource '${resource.title}'.`,
      req,
    });
    res.status(201).json({ success: true, resource });
  } catch (err) {
    next(err);
  }
};

exports.updateResource = async (req, res, next) => {
  try {
    const resource = await ResearchResource.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true,
    });
    if (!resource) {
      return res.status(404).json({ success: false, message: 'Research resource not found.' });
    }
    res.json({ success: true, resource });
  } catch (err) {
    next(err);
  }
};

exports.deleteResource = async (req, res, next) => {
  try {
    const resource = await ResearchResource.findByIdAndDelete(req.params.id);
    if (!resource) {
      return res.status(404).json({ success: false, message: 'Research resource not found.' });
    }
    res.json({ success: true, message: 'Research resource deleted.' });
  } catch (err) {
    next(err);
  }
};

exports.getSettingsAdmin = async (_req, res, next) => {
  try {
    let settings = await SystemSetting.findOne({ key: 'global' });
    if (!settings) {
      settings = await SystemSetting.create({ key: 'global' });
    }
    res.json({ success: true, settings });
  } catch (err) {
    next(err);
  }
};

exports.updateSettings = async (req, res, next) => {
  try {
    const allowed = [
      'siteName',
      'projectTitle',
      'projectSubtitle',
      'contactEmail',
      'allowRegistration',
      'maintenanceMode',
      'maxUploadSizeMb',
      'announcementBanner',
      'disclaimerText',
    ];
    const updates = { updatedBy: req.user._id };
    for (const k of allowed) {
      if (req.body[k] !== undefined) updates[k] = req.body[k];
    }

    const settings = await SystemSetting.findOneAndUpdate(
      { key: 'global' },
      { $set: updates },
      { new: true, upsert: true }
    );

    await logActivity({
      userId: req.user._id,
      userEmail: req.user.email,
      action: 'ADMIN_SETTINGS_UPDATED',
      category: 'admin',
      details: 'Updated platform system settings.',
      req,
    });

    res.json({ success: true, message: 'System settings saved.', settings });
  } catch (err) {
    next(err);
  }
};
