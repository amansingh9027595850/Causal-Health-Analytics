const ActivityLog = require('../models/ActivityLog');

const logActivity = async ({ userId = null, userEmail = '', action, category = 'auth', details = '', metadata = {}, req = null }) => {
  try {
    const ipAddress = req
      ? req.headers['x-forwarded-for']?.split(',')[0]?.trim() || req.socket?.remoteAddress || ''
      : '';
    await ActivityLog.create({
      userId,
      userEmail,
      action,
      category,
      details,
      metadata,
      ipAddress,
    });
  } catch (err) {
    console.error('Failed to write activity log:', err.message);
  }
};

module.exports = { logActivity };
