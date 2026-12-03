const nodemailer = require('nodemailer');

let transporter = null;

const getTransporter = () => {
  if (transporter) return transporter;

  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_APP_PASSWORD;

  if (!user || !pass) {
    throw new Error(
      'SMTP_USER or SMTP_APP_PASSWORD is missing in environment variables. Cannot send verification emails.'
    );
  }

  transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST || 'smtp.gmail.com',
    port: Number(process.env.SMTP_PORT || 587),
    secure: process.env.SMTP_SECURE === 'true',
    auth: {
      user,
      pass,
    },
  });

  return transporter;
};

const buildOtpEmailHtml = ({ fullName, otp, purpose = 'password_reset', expiresMinutes = 5 }) => {
  const isReset = purpose === 'password_reset';
  const headline = isReset ? 'Password Recovery Verification Code' : 'Verify Your Research Account Email';
  const intro = isReset
    ? 'We received a request to reset the password for your CausalHealth Analytics account. Use the one-time verification code below to continue.'
    : 'Welcome to CausalHealth Analytics. Please enter the one-time verification code below to verify your email address.';

  return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${headline}</title>
</head>
<body style="margin:0;padding:0;background-color:#f1f5f9;font-family:'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0f172a;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#f1f5f9;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="600" cellspacing="0" cellpadding="0" style="max-width:600px;width:100%;background-color:#ffffff;border-radius:16px;overflow:hidden;box-shadow:0 10px 25px rgba(15,23,42,0.08);border:1px solid #e2e8f0;">
          <tr>
            <td style="background:linear-gradient(135deg,#0f172a 0%,#0d9488 100%);padding:28px 32px;text-align:left;">
              <div style="font-size:12px;letter-spacing:1.5px;text-transform:uppercase;color:#99f6e4;font-weight:700;">
                CausalHealth Analytics Platform
              </div>
              <h1 style="margin:8px 0 0 0;font-size:20px;line-height:1.35;color:#ffffff;font-weight:700;">
                Causal Inference Methods for Observational Healthcare Data
              </h1>
            </td>
          </tr>
          <tr>
            <td style="padding:32px;">
              <h2 style="margin:0 0 12px 0;font-size:18px;color:#0f172a;">${headline}</h2>
              <p style="margin:0 0 16px 0;font-size:14px;line-height:1.6;color:#334155;">
                Hello ${fullName || 'Researcher'},
              </p>
              <p style="margin:0 0 24px 0;font-size:14px;line-height:1.6;color:#334155;">
                ${intro}
              </p>
              <div style="background-color:#f0fdfa;border:1px dashed #0d9488;border-radius:12px;padding:20px;text-align:center;margin:0 0 24px 0;">
                <div style="font-size:11px;text-transform:uppercase;letter-spacing:1.4px;color:#0f766e;font-weight:700;margin-bottom:8px;">
                  Your 6-Digit One-Time Password (OTP)
                </div>
                <div style="font-size:34px;font-weight:800;letter-spacing:8px;color:#0f172a;font-family:'Courier New',monospace;">
                  ${otp}
                </div>
                <div style="margin-top:10px;font-size:12px;color:#0f766e;font-weight:600;">
                  Expires in ${expiresMinutes} minutes &bull; Single-use only
                </div>
              </div>
              <div style="background-color:#fff7ed;border-left:4px solid #f59e0b;border-radius:6px;padding:12px 16px;margin-bottom:20px;">
                <p style="margin:0;font-size:12.5px;line-height:1.5;color:#92400e;">
                  <strong>Security Notice:</strong> Never share this OTP with anyone. Our team will never ask for your password or verification code. If you did not request this action, you can safely ignore this email and review your account security.
                </p>
              </div>
              <p style="margin:0;font-size:12px;color:#64748b;line-height:1.5;">
                Sent from the official CausalHealth verification system (${process.env.SMTP_USER}).
              </p>
            </td>
          </tr>
          <tr>
            <td style="background-color:#f8fafc;padding:18px 32px;border-top:1px solid #e2e8f0;text-align:center;font-size:11.5px;color:#64748b;">
              &copy; ${new Date().getFullYear()} CausalHealth Research Platform &bull; Observational Healthcare Analytics
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
  `;
};

const sendOtpEmail = async ({ to, fullName, otp, purpose = 'password_reset' }) => {
  const mailer = getTransporter();
  const fromName = process.env.EMAIL_FROM_NAME || 'CausalHealth Analytics';
  const subject =
    purpose === 'password_reset'
      ? 'Password Reset OTP - CausalHealth Analytics'
      : 'Verify Your Email OTP - CausalHealth Analytics';

  const info = await mailer.sendMail({
    from: `"${fromName}" <${process.env.SMTP_USER}>`,
    to,
    subject,
    html: buildOtpEmailHtml({ fullName, otp, purpose, expiresMinutes: 5 }),
  });

  return info;
};

module.exports = { sendOtpEmail };
