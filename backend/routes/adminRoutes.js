const express = require('express');
const { body } = require('express-validator');
const adminController = require('../controllers/adminController');
const { protect, requireAdmin } = require('../middleware/auth');
const { validateRequest } = require('../middleware/errorHandler');

const router = express.Router();

router.use(protect, requireAdmin);

router.get('/dashboard', adminController.getAdminDashboard);

router.get('/users', adminController.getAllUsers);
router.get('/users/:id/activity', adminController.getUserActivity);
router.put('/users/:id', adminController.updateUser);
router.delete('/users/:id', adminController.deleteUser);

router.get('/datasets', adminController.getAllDatasets);
router.post('/datasets/sample', adminController.seedSampleDatasetsAdmin);
router.delete('/datasets/:id', adminController.deleteDatasetAdmin);

router.get('/analyses', adminController.getAllAnalyses);
router.delete('/analyses/:id', adminController.deleteAnalysisAdmin);

router.get('/activity-logs', adminController.getActivityLogs);

router.post(
  '/resources',
  [
    body('title').trim().notEmpty().withMessage('Resource title is required.'),
    body('category').isIn(['concept', 'terminology', 'formula', 'methodology', 'reference']),
    body('summary').trim().notEmpty(),
    body('content').trim().notEmpty(),
    validateRequest,
  ],
  adminController.createResource
);
router.put('/resources/:id', adminController.updateResource);
router.delete('/resources/:id', adminController.deleteResource);

router.get('/settings', adminController.getSettingsAdmin);
router.put('/settings', adminController.updateSettings);

module.exports = router;
