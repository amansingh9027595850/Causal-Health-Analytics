import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Mail, KeyRound, Lock, ArrowLeft, Clock, CheckCircle2 } from 'lucide-react';
import api, { getErrorMessage } from '../../services/api';
import { useToast } from '../../context/ToastContext';

export default function ForgotPasswordPage() {
  const [step, setStep] = useState(1); // 1: email, 2: otp, 3: new password
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [expiresSec, setExpiresSec] = useState(0);
  const [cooldownSec, setCooldownSec] = useState(0);

  const toast = useToast();
  const navigate = useNavigate();

  useEffect(() => {
    if (expiresSec <= 0) return;
    const t = setInterval(() => setExpiresSec((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(t);
  }, [expiresSec]);

  useEffect(() => {
    if (cooldownSec <= 0) return;
    const t = setInterval(() => setCooldownSec((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(t);
  }, [cooldownSec]);

  const formatTimer = (sec) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const handleRequestOtp = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await api.post('/auth/forgot-password', { email });
      toast.success(res.data.message);
      setExpiresSec(res.data.expiresInSeconds || 300);
      setCooldownSec(res.data.cooldownSeconds || 60);
      setStep(2);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to send password reset OTP.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleResendOtp = async () => {
    try {
      const res = await api.post('/auth/resend-otp', { email, purpose: 'password_reset' });
      toast.success(res.data.message);
      setExpiresSec(300);
      setCooldownSec(res.data.cooldownSeconds || 60);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to resend OTP.'));
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await api.post('/auth/verify-otp', { email, otp });
      toast.success(res.data.message);
      setStep(3);
    } catch (err) {
      toast.error(getErrorMessage(err, 'OTP verification failed.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      return toast.error('Passwords do not match.');
    }
    setSubmitting(true);
    try {
      const res = await api.post('/auth/reset-password', { email, otp, newPassword, confirmPassword });
      toast.success(res.data.message);
      navigate('/login');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Unable to reset password.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center px-4 py-12 bg-gradient-to-br from-slate-50 via-sky-50/40 to-teal-50/30 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950">
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-md rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl p-7 sm:p-8 space-y-6"
      >
        {/* Stepper */}
        <div className="flex items-center justify-between text-xs font-semibold">
          {[1, 2, 3].map((n) => (
            <div key={n} className="flex items-center gap-1.5">
              <div
                className={`w-6 h-6 rounded-full flex items-center justify-center ${
                  step >= n ? 'bg-teal-600 text-white' : 'bg-slate-200 dark:bg-slate-800 text-slate-500'
                }`}
              >
                {step > n ? <CheckCircle2 className="w-3.5 h-3.5" /> : n}
              </div>
              <span className={step >= n ? 'text-slate-900 dark:text-white' : 'text-slate-400'}>
                {n === 1 ? 'Email' : n === 2 ? 'Verify OTP' : 'New Password'}
              </span>
            </div>
          ))}
        </div>

        <div className="space-y-1">
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">
            {step === 1 ? 'Forgot Password' : step === 2 ? 'Enter Verification OTP' : 'Create New Password'}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {step === 1 && 'Enter your registered email to receive a 6-digit recovery OTP.'}
            {step === 2 && `We sent a 6-digit OTP to ${email}. Enter it before it expires.`}
            {step === 3 && 'OTP verified! Set a strong new password for your account.'}
          </p>
        </div>

        {step === 1 && (
          <form onSubmit={handleRequestOtp} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Registered Email Address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 rounded-xl bg-gradient-to-r from-slate-900 to-teal-700 dark:from-teal-600 dark:to-sky-600 text-white text-sm font-semibold hover:opacity-95 disabled:opacity-50 transition"
            >
              {submitting ? 'Sending 6-Digit OTP...' : 'Send Recovery OTP'}
            </button>
          </form>
        )}

        {step === 2 && (
          <form onSubmit={handleVerifyOtp} className="space-y-4">
            <div className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800 text-xs">
              <span className="inline-flex items-center gap-1.5 font-medium text-sky-800 dark:text-sky-300">
                <Clock className="w-4 h-4" />
                {expiresSec > 0 ? `Expires in ${formatTimer(expiresSec)}` : 'OTP Expired'}
              </span>
              <span className="text-slate-500">Max 5 attempts</span>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                6-Digit OTP Code
              </label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  maxLength={6}
                  required
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                  placeholder="000000"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-base tracking-[0.35em] font-mono focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting || otp.length !== 6 || expiresSec === 0}
              className="w-full py-3 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-sm font-semibold disabled:opacity-50 transition"
            >
              {submitting ? 'Verifying OTP...' : 'Verify OTP'}
            </button>

            <div className="flex items-center justify-between text-xs">
              <button
                type="button"
                disabled={cooldownSec > 0}
                onClick={handleResendOtp}
                className="text-teal-600 dark:text-teal-400 font-semibold disabled:opacity-50 hover:underline"
              >
                {cooldownSec > 0 ? `Resend OTP in ${cooldownSec}s` : 'Resend OTP'}
              </button>
              <button type="button" onClick={() => setStep(1)} className="text-slate-500 hover:underline">
                Use another email
              </button>
            </div>
          </form>
        )}

        {step === 3 && (
          <form onSubmit={handleResetPassword} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                New Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="8+ chars, A-Z, a-z, 0-9"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Confirm New Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Confirm new password"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 rounded-xl bg-gradient-to-r from-slate-900 to-teal-700 text-white text-sm font-semibold disabled:opacity-50 transition"
            >
              {submitting ? 'Updating Password...' : 'Reset Password'}
            </button>
          </form>
        )}

        <div className="pt-2 border-t border-slate-100 dark:border-slate-800 text-center">
          <Link
            to="/login"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-teal-600"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Sign In
          </Link>
        </div>
      </motion.div>
    </div>
  );
}
