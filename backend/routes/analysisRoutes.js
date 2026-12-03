const express = require('express');
const { body } = require('express-validator');
const analysisController = require('../controllers/analysisController');
const { protect } = require('../middleware/auth');
const { validateRequest } = require('../middleware/errorHandler');

const router = express.Router();

router.use(protect);

router.post(
  '/run',
  [
    body('datasetId').isMongoId().withMessage('Valid datasetId is required.'),
    body('treatmentVariable').trim().notEmpty().withMessage('Treatment variable is required.'),
    body('outcomeVariable').trim().notEmpty().withMessage('Outcome variable is required.'),
    body('confounders').isArray({ min: 1 }).withMessage('Select at least one confounding variable.'),
    body('method')
      .isIn(['psm', 'iptw', 'regression_adjustment', 'doubly_robust', 'did', 'causal_forest'])
      .withMessage('Invalid causal inference method.'),
    validateRequest,
  ],
  analysisController.runAnalysis
);

router.get('/', analysisController.getAnalyses);
router.get('/:id', analysisController.getAnalysisById);
router.get('/:id/report/:format', analysisController.exportReport);
router.delete('/:id', analysisController.deleteAnalysis);

module.exports = router;
