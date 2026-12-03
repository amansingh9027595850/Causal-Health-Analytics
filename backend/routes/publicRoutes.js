const express = require('express');
const publicController = require('../controllers/publicController');

const router = express.Router();

router.get('/resources', publicController.getResources);
router.get('/settings', publicController.getPublicSettings);

module.exports = router;
