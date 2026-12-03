const ResearchResource = require('../models/ResearchResource');
const SystemSetting = require('../models/SystemSetting');

exports.getResources = async (req, res, next) => {
  try {
    const { category = '', search = '' } = req.query;
    const query = { isPublished: true };
    if (category) query.category = category;
    if (search.trim()) {
      const regex = new RegExp(search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      query.$or = [{ title: regex }, { summary: regex }, { content: regex }, { tags: regex }];
    }

    const resources = await ResearchResource.find(query).sort({ year: -1, createdAt: -1 });
    res.json({ success: true, resources });
  } catch (err) {
    next(err);
  }
};

exports.getPublicSettings = async (_req, res, next) => {
  try {
    const settings = await SystemSetting.findOne({ key: 'global' }).select(
      'siteName projectTitle projectSubtitle contactEmail allowRegistration maintenanceMode announcementBanner disclaimerText'
    );
    res.json({ success: true, settings });
  } catch (err) {
    next(err);
  }
};
