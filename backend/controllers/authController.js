const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const OtpVerification = require('../models/OtpVerification');
const SystemSetting = require('../models/SystemSetting');
const { sendOtpEmail } = require('../services/emailService');
const { logActivity } = require('../utils/activityLogger');
const { getJwtSecret } = require('../middleware/auth');

const OTP_EXPIRY_MS = 5 * 60 * 1000; // 5 minutes
const RESEND_COOLDOWN_MS = 60 * 1000; // 60 seconds
const MAX_OTP_ATTEMPTS = 5;

const isStrongPassword = (pwd) => {
  if (typeof pwd !== 'string' || pwd.length < 8) return false;
  return /[A-Z]/.test(pwd) && /[a-z]/.test(pwd) && /[0-9]/.test(pwd);
};

const signToken = (user) =>
  jwt.sign({ id: user._id.toString(), role: user.role }, getJwtSecret(), {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });

const setAuthCookie = (res, token) => {
  const isProd = process.env.NODE_ENV === 'production';
  res.cookie('accessToken', token, {
    httpOnly: true,
    secure: process.env.COOKIE_SECURE === 'true' || isProd,
    sameSite: isProd ? 'none' : 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
};

const sanitizeUser = (u) => ({
  _id: u._id,
  id: u._id,
  fullName: u.fullName,
  email: u.email,
  role: u.role,
  isVerified: u.isVerified,
  isActive: u.isActive,
  institution: u.institution || '',
  bio: u.bio || '',
  lastLoginAt: u.lastLoginAt,
  createdAt: u.createdAt,
});

const createAndDispatchOtp = async ({ email, fullName, purpose }) => {
  const normalizedEmail = email.trim().toLowerCase();

  const latest = await OtpVerification.findOne({ email: normalizedEmail, purpose }).sort({ createdAt: -1 });
  if (latest && latest.lastSentAt) {
    const elapsed = Date.now() - new Date(latest.lastSentAt).getTime();
    if (elapsed < RESEND_COOLDOWN_MS) {
      const waitSec = Math.ceil((RESEND_COOLDOWN_MS - elapsed) / 1000);
      const err = new Error(`Please wait ${waitSec} seconds before requesting a new OTP.`);
      err.statusCode = 429;
      err.retryAfterSeconds = waitSec;
      throw err;
    }
  }

  // Invalidate any previous unused OTPs for this email + purpose
  await OtpVerification.updateMany(
    { email: normalizedEmail, purpose, used: false },
    { $set: { used: true } }
  );

  const otp = String(crypto.randomInt(100000, 1000000));
  const otpHash = await bcrypt.hash(otp, 10);

  const record = await OtpVerification.create({
    email: normalizedEmail,
    purpose,
    otpHash,
    expiresAt: new Date(Date.now() + OTP_EXPIRY_MS),
    attempts: 0,
    verified: false,
    used: false,
    lastSentAt: new Date(),
  });

  try {
    await sendOtpEmail({ to: normalizedEmail, fullName, otp, purpose });
  } catch (mailErr) {
    await OtpVerification.deleteOne({ _id: record._id });
    console.error('SMTP email dispatch error:', mailErr.message);
    const err = new Error(
      'Unable to send OTP verification email. Please verify Gmail SMTP credentials (SMTP_USER and SMTP_APP_PASSWORD) in server configuration.'
    );
    err.statusCode = 502;
    throw err;
  }

  return record;
};

exports.register = async (req, res, next) => {
  try {
    const settings = await SystemSetting.findOne({ key: 'global' });
    if (settings && settings.allowRegistration === false) {
      return res.status(403).json({
        success: false,
        message: 'New user registrations are currently paused by the administrator.',
      });
    }

    const { fullName, email, password, confirmPassword, institution } = req.body;
    const normalizedEmail = email.trim().toLowerCase();

    if (password !== confirmPassword) {
      return res.status(400).json({ success: false, message: 'Passwords do not match.' });
    }
    if (!isStrongPassword(password)) {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 8 characters and include uppercase, lowercase, and a number.',
      });
    }

    const existing = await User.findOne({ email: normalizedEmail });
    if (existing) {
      return res.status(409).json({ success: false, message: 'An account with this email already exists.' });
    }

    const passwordHash = await bcrypt.hash(password, 12);
    // Security rule: registration ALWAYS assigns standard 'user' role, regardless of email
    const user = await User.create({
      fullName: fullName.trim(),
      email: normalizedEmail,
      passwordHash,
      role: 'user',
      isVerified: false,
      isActive: true,
      institution: institution ? institution.trim() : '',
    });

    try {
      await createAndDispatchOtp({
        email: normalizedEmail,
        fullName: user.fullName,
        purpose: 'email_verification',
      });
    } catch (otpErr) {
      // Remove unverified user if OTP dispatch failed on registration so they can retry cleanly
      await User.deleteOne({ _id: user._id });
      return next(otpErr);
    }

    await logActivity({
      userId: user._id,
      userEmail: user.email,
      action: 'USER_REGISTERED',
      category: 'auth',
      details: 'New account registered and email verification OTP sent.',
      req,
    });

    res.status(201).json({
      success: true,
      requiresVerification: true,
      email: user.email,
      message: 'Registration successful! A 6-digit verification OTP has been sent to your email.',
    });
  } catch (err) {
    next(err);
  }
};

exports.verifyEmailOtp = async (req, res, next) => {
  try {
    const { email, otp } = req.body;
    const normalizedEmail = email.trim().toLowerCase();

    const user = await User.findOne({ email: normalizedEmail });
    if (!user) {
      return res.status(404).json({ success: false, message: 'Account not found.' });
    }
    if (user.isVerified) {
      return res.json({ success: true, message: 'Email is already verified. You can log in.' });
    }

    const record = await OtpVerification.findOne({
      email: normalizedEmail,
      purpose: 'email_verification',
      used: false,
    }).sort({ createdAt: -1 });

    if (!record) {
      return res.status(400).json({
        success: false,
        message: 'No active verification code found. Please request a new OTP.',
      });
    }
    if (record.expiresAt < new Date()) {
      record.used = true;
      await record.save();
      return res.status(400).json({ success: false, message: 'OTP has expired. Please request a new code.' });
    }
    if (record.attempts >= MAX_OTP_ATTEMPTS) {
      record.used = true;
      await record.save();
      return res.status(429).json({
        success: false,
        message: 'Maximum verification attempts exceeded. Please request a new OTP.',
      });
    }

    const isMatch = await bcrypt.compare(String(otp).trim(), record.otpHash);
    if (!isMatch) {
      record.attempts += 1;
      await record.save();
      const remaining = Math.max(0, MAX_OTP_ATTEMPTS - record.attempts);
      return res.status(400).json({
        success: false,
        message: `Invalid OTP code. ${remaining} attempt(s) remaining.`,
      });
    }

    record.verified = true;
    record.used = true;
    await record.save();

    user.isVerified = true;
    user.lastLoginAt = new Date();
    await user.save();

    const token = signToken(user);
    setAuthCookie(res, token);

    await logActivity({
      userId: user._id,
      userEmail: user.email,
      action: 'EMAIL_VERIFIED',
      category: 'auth',
      details: 'Email verified successfully via 6-digit OTP.',
      req,
    });

    res.json({
      success: true,
      message: 'Email verified successfully!',
      token,
      user: sanitizeUser(user),
    });
  } catch (err) {
    next(err);
  }
};

exports.resendOtp = async (req, res, next) => {
  try {
    const { email, purpose = 'password_reset' } = req.body;
    const normalizedEmail = email.trim().toLowerCase();

    const user = await User.findOne({ email: normalizedEmail });
    if (!user) {
      return res.status(404).json({ success: false, message: 'No account found with that email address.' });
    }
    if (!user.isActive) {
      return res.status(403).json({ success: false, message: 'Account is deactivated. Contact administrator.' });
    }

    await createAndDispatchOtp({
      email: normalizedEmail,
      fullName: user.fullName,
      purpose: purpose === 'email_verification' ? 'email_verification' : 'password_reset',
    });

    res.json({
      success: true,
      cooldownSeconds: 60,
      message: 'A fresh 6-digit OTP has been sent to your email address.',
    });
  } catch (err) {
    next(err);
  }
};

exports.login = async (req, res, next) => {
  try {
    const { email, password } = req.body;
    const normalizedEmail = email.trim().toLowerCase();

    const user = await User.findOne({ email: normalizedEmail }).select('+passwordHash');
    if (!user) {
      return res.status(401).json({ success: false, message: 'Invalid email or password.' });
    }

    const validPassword = await bcrypt.compare(password, user.passwordHash);
    if (!validPassword) {
      await logActivity({
        userId: user._id,
        userEmail: user.email,
        action: 'LOGIN_FAILED',
        category: 'auth',
        details: 'Failed login attempt (incorrect password).',
        req,
      });
      return res.status(401).json({ success: false, message: 'Invalid email or password.' });
    }

    if (!user.isActive) {
      return res.status(403).json({
        success: false,
        message: 'Your account has been deactivated. Please contact the administrator.',
      });
    }

    if (!user.isVerified) {
      return res.status(403).json({
        success: false,
        requiresVerification: true,
        email: user.email,
        message: 'Please verify your email address with the 6-digit OTP before logging in.',
      });
    }

    user.lastLoginAt = new Date();
    await user.save();

    const token = signToken(user);
    setAuthCookie(res, token);

    await logActivity({
      userId: user._id,
      userEmail: user.email,
      action: 'USER_LOGIN',
      category: 'auth',
      details: `Signed in (${user.role}).`,
      req,
    });

    res.json({
      success: true,
      message: 'Login successful.',
      token,
      user: sanitizeUser(user),
    });
  } catch (err) {
    next(err);
  }
};

exports.forgotPassword = async (req, res, next) => {
  try {
    const { email } = req.body;
    const normalizedEmail = email.trim().toLowerCase();

    const user = await User.findOne({ email: normalizedEmail });
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'No registered account was found for that email address.',
      });
    }
    if (!user.isActive) {
      return res.status(403).json({
        success: false,
        message: 'This account is deactivated and cannot reset its password.',
      });
    }

    await createAndDispatchOtp({
      email: normalizedEmail,
      fullName: user.fullName,
      purpose: 'password_reset',
    });

    await logActivity({
      userId: user._id,
      userEmail: user.email,
      action: 'PASSWORD_RESET_OTP_SENT',
      category: 'auth',
      details: 'Password recovery 6-digit OTP emailed.',
      req,
    });

    res.json({
      success: true,
      cooldownSeconds: 60,
      expiresInSeconds: 300,
      message: 'A 6-digit password recovery OTP has been sent to your email address (valid for 5 minutes).',
    });
  } catch (err) {
    next(err);
  }
};

exports.verifyOtp = async (req, res, next) => {
  try {
    const { email, otp } = req.body;
    const normalizedEmail = email.trim().toLowerCase();

    const record = await OtpVerification.findOne({
      email: normalizedEmail,
      purpose: 'password_reset',
      used: false,
    }).sort({ createdAt: -1 });

    if (!record) {
      return res.status(400).json({
        success: false,
        message: 'No active OTP request found. Please request a new password reset code.',
      });
    }

    if (record.expiresAt < new Date()) {
      record.used = true;
      await record.save();
      return res.status(400).json({
        success: false,
        message: 'This OTP has expired (5-minute limit). Please request a new one.',
      });
    }

    if (record.attempts >= MAX_OTP_ATTEMPTS) {
      record.used = true;
      await record.save();
      return res.status(429).json({
        success: false,
        message: 'Maximum OTP verification attempts reached. Please request a new OTP.',
      });
    }

    const isMatch = await bcrypt.compare(String(otp).trim(), record.otpHash);
    if (!isMatch) {
      record.attempts += 1;
      await record.save();
      const remaining = Math.max(0, MAX_OTP_ATTEMPTS - record.attempts);
      return res.status(400).json({
        success: false,
        message: `Incorrect OTP code. ${remaining} attempt(s) remaining.`,
      });
    }

    record.verified = true;
    await record.save();

    res.json({
      success: true,
      message: 'OTP verified successfully. You may now set your new password.',
    });
  } catch (err) {
    next(err);
  }
};

exports.resetPassword = async (req, res, next) => {
  try {
    const { email, otp, newPassword, confirmPassword } = req.body;
    const normalizedEmail = email.trim().toLowerCase();

    if (newPassword !== confirmPassword) {
      return res.status(400).json({ success: false, message: 'Passwords do not match.' });
    }
    if (!isStrongPassword(newPassword)) {
      return res.status(400).json({
        success: false,
        message: 'New password must be at least 8 characters and include uppercase, lowercase, and a number.',
      });
    }

    const record = await OtpVerification.findOne({
      email: normalizedEmail,
      purpose: 'password_reset',
      used: false,
      verified: true,
    }).sort({ createdAt: -1 });

    if (!record) {
      return res.status(400).json({
        success: false,
        message: 'OTP verification is required before resetting your password.',
      });
    }

    if (record.expiresAt < new Date()) {
      record.used = true;
      await record.save();
      return res.status(400).json({
        success: false,
        message: 'OTP session expired. Please restart password recovery.',
      });
    }

    if (otp) {
      const stillMatches = await bcrypt.compare(String(otp).trim(), record.otpHash);
      if (!stillMatches) {
        return res.status(400).json({ success: false, message: 'OTP verification mismatch.' });
      }
    }

    const user = await User.findOne({ email: normalizedEmail }).select('+passwordHash');
    if (!user) {
      return res.status(404).json({ success: false, message: 'User account not found.' });
    }

    user.passwordHash = await bcrypt.hash(newPassword, 12);
    user.isVerified = true;
    await user.save();

    // Invalidate all password_reset OTPs for this user (single-use enforcement)
    await OtpVerification.updateMany(
      { email: normalizedEmail, purpose: 'password_reset' },
      { $set: { used: true } }
    );

    await logActivity({
      userId: user._id,
      userEmail: user.email,
      action: 'PASSWORD_RESET_COMPLETED',
      category: 'auth',
      details: 'Password reset completed via verified email OTP.',
      req,
    });

    res.json({
      success: true,
      message: 'Your password has been updated successfully. You can now log in.',
    });
  } catch (err) {
    next(err);
  }
};

exports.logout = async (req, res) => {
  if (req.user) {
    await logActivity({
      userId: req.user._id,
      userEmail: req.user.email,
      action: 'USER_LOGOUT',
      category: 'auth',
      details: 'User logged out.',
      req,
    });
  }

  res.clearCookie('accessToken', {
    httpOnly: true,
    sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
    secure: process.env.COOKIE_SECURE === 'true' || process.env.NODE_ENV === 'production',
  });

  res.json({ success: true, message: 'Logged out successfully.' });
};

exports.getMe = async (req, res) => {
  res.json({ success: true, user: sanitizeUser(req.user) });
};
