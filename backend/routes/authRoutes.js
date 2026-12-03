const express = require('express');
const { body } = require('express-validator');
const authController = require('../controllers/authController');
const { protect } = require('../middleware/auth');
const { authLimiter, otpLimiter } = require('../middleware/rateLimiter');
const { validateRequest } = require('../middleware/errorHandler');

const router = express.Router();

router.post(
  '/register',
  authLimiter,
  [
    body('fullName').trim().isLength({ min: 2, max: 100 }).withMessage('Full name must be 2 to 100 characters.'),
    body('email').isEmail().normalizeEmail().withMessage('Valid email address is required.'),
    body('password').isLength({ min: 8 }).withMessage('Password must be at least 8 characters.'),
    body('confirmPassword').notEmpty().withMessage('Please confirm your password.'),
    validateRequest,
  ],
  authController.register
);

router.post(
  '/verify-email',
  otpLimiter,
  [
    body('email').isEmail().normalizeEmail().withMessage('Valid email is required.'),
    body('otp').isLength({ min: 6, max: 6 }).isNumeric().withMessage('6-digit numeric OTP is required.'),
    validateRequest,
  ],
  authController.verifyEmailOtp
);

router.post(
  '/resend-otp',
  otpLimiter,
  [
    body('email').isEmail().normalizeEmail().withMessage('Valid email is required.'),
    validateRequest,
  ],
  authController.resendOtp
);

router.post(
  '/login',
  authLimiter,
  [
    body('email').isEmail().normalizeEmail().withMessage('Valid email is required.'),
    body('password').notEmpty().withMessage('Password is required.'),
    validateRequest,
  ],
  authController.login
);

router.post(
  '/forgot-password',
  otpLimiter,
  [
    body('email').isEmail().normalizeEmail().withMessage('Valid email is required.'),
    validateRequest,
  ],
  authController.forgotPassword
);

router.post(
  '/verify-otp',
  otpLimiter,
  [
    body('email').isEmail().normalizeEmail().withMessage('Valid email is required.'),
    body('otp').isLength({ min: 6, max: 6 }).isNumeric().withMessage('6-digit numeric OTP is required.'),
    validateRequest,
  ],
  authController.verifyOtp
);

router.post(
  '/reset-password',
  authLimiter,
  [
    body('email').isEmail().normalizeEmail().withMessage('Valid email is required.'),
    body('newPassword').isLength({ min: 8 }).withMessage('New password must be at least 8 characters.'),
    body('confirmPassword').notEmpty().withMessage('Confirm password is required.'),
    validateRequest,
  ],
  authController.resetPassword
);

router.post('/logout', authController.logout);
router.get('/me', protect, authController.getMe);

module.exports = router;
