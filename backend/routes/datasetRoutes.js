const express = require('express');
const { body } = require('express-validator');
const datasetController = require('../controllers/datasetController');
const { protect } = require('../middleware/auth');
const { uploadDatasetFile } = require('../middleware/upload');
const { validateRequest } = require('../middleware/errorHandler');

const router = express.Router();

router.use(protect);

router.post('/upload', uploadDatasetFile.single('file'), datasetController.uploadDataset);
router.post('/sample', datasetController.loadSampleDatasets);
router.get('/', datasetController.getDatasets);
router.get('/:id', datasetController.getDatasetById);
router.get('/:id/preview', datasetController.previewDataset);
router.get('/:id/download', datasetController.downloadDataset);
router.put(
  '/:id/variables',
  [
    body('treatmentVariable').optional().isString(),
    body('outcomeVariable').optional().isString(),
    body('confounders').optional().isArray(),
    validateRequest,
  ],
  datasetController.updateVariableMapping
);
router.delete('/:id', datasetController.deleteDataset);

module.exports = router;
