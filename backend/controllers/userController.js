const bcrypt = require('bcryptjs');
const User = require('../models/User');
const Dataset = require('../models/Dataset');
const Analysis = require('../models/Analysis');
const ActivityLog = require('../models/ActivityLog');
const { logActivity } = require('../utils/activityLogger');

const isStrongPassword = (pwd) =>
  typeof pwd === 'string' && pwd.length >= 8 && /[A-Z]/.test(pwd) && /[a-z]/.test(pwd) && /[0-9]/.test(pwd);

exports.getDashboardStats = async (req, res, next) => {
  try {
    const userId = req.user._id;

    const [totalDatasets, totalAnalyses, recentAnalyses, recentActivity, allAnalyses] = await Promise.all([
      Dataset.countDocuments({ userId }),
      Analysis.countDocuments({ userId }),
      Analysis.find({ userId }).sort({ createdAt: -1 }).limit(6),
      ActivityLog.find({ userId }).sort({ createdAt: -1 }).limit(8),
      Analysis.find({ userId }).select('method results createdAt datasetName'),
    ]);

    const methodCounts = {};
    const effectComparisons = [];
    for (const a of allAnalyses) {
      methodCounts[a.method] = (methodCounts[a.method] || 0) + 1;
      const ate = a.results?.estimands?.ate;
      const att = a.results?.estimands?.att;
      effectComparisons.push({
        id: a._id,
        label: `${a.method.toUpperCase()} (${a.datasetName.slice(0, 18)})`,
        method: a.method,
        ate: ate?.available ? ate.estimate : null,
        att: att?.available ? att.estimate : null,
        createdAt: a.createdAt,
      });
    }

    const methodChartData = Object.entries(methodCounts).map(([method, count]) => ({
      method: method.replace('_', ' ').toUpperCase(),
      count,
    }));

    res.json({
      success: true,
      stats: {
        totalDatasets,
        totalAnalyses,
        recentAnalyses,
        recentActivity,
        methodChartData,
        effectComparisons: effectComparisons.slice(-8),
      },
    });
  } catch (err) {
    next(err);
  }
};

exports.getProfile = async (req, res, next) => {
  try {
    const userId = req.user._id;
    const [datasets, analyses] = await Promise.all([
      Dataset.find({ userId }).sort({ uploadDate: -1 }).limit(10),
      Analysis.find({ userId }).sort({ createdAt: -1 }).limit(10),
    ]);

    res.json({
      success: true,
      user: req.user,
      datasets,
      analyses,
    });
  } catch (err) {
    next(err);
  }
};

exports.updateProfile = async (req, res, next) => {
  try {
    const { fullName, institution, bio } = req.body;
    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    if (fullName !== undefined) user.fullName = fullName.trim();
    if (institution !== undefined) user.institution = institution.trim();
    if (bio !== undefined) user.bio = bio.trim();

    await user.save();

    await logActivity({
      userId: user._id,
      userEmail: user.email,
      action: 'PROFILE_UPDATED',
      category: 'profile',
      details: 'Updated profile metadata.',
      req,
    });

    res.json({
      success: true,
      message: 'Profile updated successfully.',
      user: {
        _id: user._id,
        id: user._id,
        fullName: user.fullName,
        email: user.email,
        role: user.role,
        isVerified: user.isVerified,
        isActive: user.isActive,
        institution: user.institution,
        bio: user.bio,
        createdAt: user.createdAt,
      },
    });
  } catch (err) {
    next(err);
  }
};

exports.changePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword, confirmPassword } = req.body;
    if (newPassword !== confirmPassword) {
      return res.status(400).json({ success: false, message: 'New passwords do not match.' });
    }
    if (!isStrongPassword(newPassword)) {
      return res.status(400).json({
        success: false,
        message: 'New password must be at least 8 characters and include uppercase, lowercase, and a number.',
      });
    }

    const user = await User.findById(req.user._id).select('+passwordHash');
    const matches = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!matches) {
      return res.status(400).json({ success: false, message: 'Current password is incorrect.' });
    }

    user.passwordHash = await bcrypt.hash(newPassword, 12);
    await user.save();

    await logActivity({
      userId: user._id,
      userEmail: user.email,
      action: 'PASSWORD_CHANGED',
      category: 'profile',
      details: 'Changed account password from profile settings.',
      req,
    });

    res.json({ success: true, message: 'Password updated successfully.' });
  } catch (err) {
    next(err);
  }
};
