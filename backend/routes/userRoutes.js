const express = require('express');
const { body } = require('express-validator');
const userController = require('../controllers/userController');
const { protect } = require('../middleware/auth');
const { validateRequest } = require('../middleware/errorHandler');

const router = express.Router();

router.use(protect);

router.get('/dashboard', userController.getDashboardStats);
router.get('/profile', userController.getProfile);
router.put(
  '/profile',
  [
    body('fullName').optional().trim().isLength({ min: 2, max: 100 }).withMessage('Full name must be 2 to 100 chars.'),
    body('institution').optional().trim().isLength({ max: 160 }),
    body('bio').optional().trim().isLength({ max: 500 }),
    validateRequest,
  ],
  userController.updateProfile
);
router.put(
  '/change-password',
  [
    body('currentPassword').notEmpty().withMessage('Current password is required.'),
    body('newPassword').isLength({ min: 8 }).withMessage('New password must be at least 8 characters.'),
    body('confirmPassword').notEmpty().withMessage('Please confirm new password.'),
    validateRequest,
  ],
  userController.changePassword
);

module.exports = router;
