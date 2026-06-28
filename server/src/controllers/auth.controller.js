const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const User = require('../models/User.model');
const Notification = require('../models/Notification.model');
const { getIO } = require('../config/socket');
const sendEmail = require('../utils/email');

// ─── Helpers ──────────────────────────────────────────────────────────────────
const signToken = (id) =>
  jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN });

/**
 * Password complexity enforced server-side on both change-password and reset-password.
 * Rules: min 8 chars, at least one uppercase, one digit, one special character.
 * Returns null if valid, or an error message string if invalid.
 */
const validatePasswordComplexity = (password) => {
  if (!password || password.length < 8)
    return 'Password must be at least 8 characters long.';
  if (!/[A-Z]/.test(password))
    return 'Password must contain at least one uppercase letter.';
  if (!/[0-9]/.test(password))
    return 'Password must contain at least one number.';
  if (!/[@#$%^&*!_\-+=?<>]/.test(password))
    return 'Password must contain at least one special character (@, #, $, %, ^, &, *).'
  return null;
};

const sendAuthResponse = (res, statusCode, user, message) => {
  const token = signToken(user._id);
  user.password = undefined; // strip hash before sending
  res.status(statusCode).json({ success: true, message, token, data: { user } });
};

// ─── Controllers ──────────────────────────────────────────────────────────────

/** POST /api/auth/register — Employee self-registration */
exports.register = async (req, res, next) => {
  try {
    const { fullName, employeeId, email, password, bpsGrade, department } = req.body;

    const user = await User.create({
      fullName,
      employeeId,
      email,
      password,
      bpsGrade,
      department,
      role: 'Employee',
      accountStatus: 'Pending Approval',
    });

    res.status(201).json({
      success: true,
      message: 'Registration successful, waiting for admin approval.',
      data: { userId: user._id },
    });
  } catch (err) {
    next(err);
  }
};

/** POST /api/auth/login — Authenticate and return JWT; RBAC role embedded in token */
exports.login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ success: false, message: 'Email and password are required.' });
    }

    // password field is excluded by default via select:false on the schema
    const user = await User.findOne({ email }).select('+password');

    if (!user) {
      return res.status(401).json({ message: 'Invalid email' });
    }

    if (!(await user.comparePassword(password))) {
      return res.status(401).json({ message: 'Invalid password' });
    }

    // Block Pending/Disapproved accounts from establishing sessions
    if (user.accountStatus !== 'Active') {
      return res.status(403).json({
        success: false,
        message: `Account is ${user.accountStatus}. Please contact the administrator.`,
      });
    }

    sendAuthResponse(res, 200, user, 'Login successful.');
  } catch (err) {
    next(err);
  }
};

/** POST /api/auth/forgot-password — Generate time-limited reset token and email it */
exports.forgotPassword = async (req, res, next) => {
  try {
    const emailInput = req.body.email ? req.body.email.toLowerCase().trim() : '';
    if (!emailInput) {
      return res.status(400).json({ success: false, message: 'Email address is required.' });
    }

    const user = await User.findOne({ email: emailInput });
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'Invalid Email. No account linked to this address.',
      });
    }

    // Raw token sent in email; SHA-256 hash stored in DB — token exposure never reveals the stored value
    const resetToken = crypto.randomBytes(32).toString('hex');
    user.passwordResetToken   = crypto.createHash('sha256').update(resetToken).digest('hex');
    user.passwordResetExpires = Date.now() + 10 * 60 * 1000; // 10-minute window
    await user.save({ validateBeforeSave: false });

    // Reset link resolves to the running client instance; no hardcoded domains
    const clientOrigin = process.env.CLIENT_ORIGIN || 'http://localhost:5173';
    const resetUrl = `${clientOrigin}/reset-password/${resetToken}`;

    const htmlContent = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Reset Your Password</title>
  <style>
    body { font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; background-color: #f8fafc; margin: 0; padding: 0; -webkit-font-smoothing: antialiased; }
    .email-container { max-width: 600px; margin: 40px auto; background-color: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 12px rgba(0, 0, 0, 0.05); }
    .header { background: linear-gradient(135deg, #0f172a 0%, #1e293b 100%); padding: 32px 24px; text-align: center; border-bottom: 3px solid #006837; }
    .header h1 { color: #ffffff; font-size: 24px; font-weight: 700; margin: 0; letter-spacing: 0.05em; text-transform: uppercase; }
    .header p { color: #94a3b8; font-size: 11px; font-weight: 600; margin: 6px 0 0 0; letter-spacing: 0.15em; text-transform: uppercase; }
    .content { padding: 40px 32px; color: #334155; line-height: 1.6; }
    .content h2 { font-size: 20px; font-weight: 700; color: #0f172a; margin-top: 0; margin-bottom: 16px; }
    .content p { font-size: 15px; margin-top: 0; margin-bottom: 24px; color: #475569; }
    .button-container { text-align: center; margin: 32px 0; }
    .btn-reset { display: inline-block; background: linear-gradient(135deg, #006837 0%, #008748 100%); color: #ffffff !important; text-decoration: none; padding: 14px 30px; font-size: 15px; font-weight: 600; border-radius: 8px; box-shadow: 0 4px 14px rgba(0, 104, 55, 0.3); }
    .link-fallback { font-family: monospace; font-size: 12px; background-color: #f1f5f9; padding: 12px; border-radius: 6px; word-break: break-all; color: #64748b; margin-top: 24px; }
    .footer { background-color: #f8fafc; padding: 24px; text-align: center; border-top: 1px solid #e2e8f0; }
    .footer p { margin: 0; font-size: 12px; color: #64748b; line-height: 1.5; }
    .footer a { color: #006837; text-decoration: none; font-weight: 500; }
    .warning-text { font-size: 13px; color: #94a3b8; margin-top: 20px; border-top: 1px dashed #e2e8f0; padding-top: 16px; }
  </style>
</head>
<body>
  <div class="email-container">
    <div class="header">
      <h1>CDA-Insaaf</h1>
      <p>Capital Development Authority</p>
    </div>
    <div class="content">
      <h2>Password Reset Request</h2>
      <p>Hello,</p>
      <p>We received a request to reset the password for your CDA-Insaaf portal account. Click the button below to set a new password. This link is secure and will expire in <strong>10 minutes</strong>.</p>
      <div class="button-container">
        <a href="${resetUrl}" class="btn-reset" target="_blank">Reset Password</a>
      </div>
      <p>If the button doesn't work, copy and paste the following link into your browser:</p>
      <div class="link-fallback">
        ${resetUrl}
      </div>
      <div class="warning-text">
        If you did not request a password reset, please ignore this email or contact support if you have security concerns.
      </div>
    </div>
    <div class="footer">
      <p>&copy; 2026 Capital Development Authority. All rights reserved.</p>
      <p>CDA-Insaaf Grievance Portal · <a href="http://complaints.cda.gov.pk">complaints.cda.gov.pk</a></p>
    </div>
  </div>
</body>
</html>`;

    // On SMTP failure: roll back the token so it cannot be partially abused
    try {
      await sendEmail({
        email:   user.email,
        subject: 'CDA-Insaaf Portal - Password Reset Link',
        html:    htmlContent,
      });
    } catch (smtpErr) {
      user.passwordResetToken   = undefined;
      user.passwordResetExpires = undefined;
      await user.save({ validateBeforeSave: false });

      return res.status(503).json({
        success: false,
        message: 'Email delivery failed. Please try again later or contact support.',
      });
    }

    res.status(200).json({
      success: true,
      message: 'Password reset link sent to your registered email.',
    });
  } catch (err) {
    next(err);
  }
};

/** PATCH /api/auth/reset-password/:token — Validate time-limited token, set new password */
exports.resetPassword = async (req, res, next) => {
  try {
    const hashedToken = crypto
      .createHash('sha256')
      .update(req.params.token)
      .digest('hex');

    // Token must match stored hash AND not be past its expiry window
    const user = await User.findOne({
      passwordResetToken: hashedToken,
      passwordResetExpires: { $gt: Date.now() },
    });

    if (!user) {
      return res.status(400).json({ success: false, message: 'Token is invalid or has expired.' });
    }

    const complexityError = validatePasswordComplexity(req.body.password);
    if (complexityError) {
      return res.status(422).json({ success: false, message: complexityError });
    }

    user.password = req.body.password; // pre-save hook hashes this
    user.passwordResetToken = undefined;
    user.passwordResetExpires = undefined;
    await user.save();

    sendAuthResponse(res, 200, user, 'Password reset successful.');
  } catch (err) {
    next(err);
  }
};

/** PATCH /api/auth/change-password — Authenticated password change with current-password verification */
exports.changePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({
        success: false,
        message: 'Current password and new password are required.',
      });
    }

    const complexityError = validatePasswordComplexity(newPassword);
    if (complexityError) {
      return res.status(422).json({ success: false, message: complexityError });
    }

    const user = await User.findById(req.user._id).select('+password');

    if (!(await user.comparePassword(currentPassword))) {
      return res.status(401).json({
        success: false,
        message: 'Current password is incorrect.',
        field: 'currentPassword', // lets the frontend highlight the specific field
      });
    }

    // Prevent re-use of the existing password
    if (await user.comparePassword(newPassword)) {
      return res.status(422).json({
        success: false,
        message: 'New password must be different from your current password.',
      });
    }

    user.password = newPassword; // pre-save hook hashes this
    await user.save();

    sendAuthResponse(res, 200, user, 'Password changed successfully.');
  } catch (err) {
    next(err);
  }
};

/** POST /api/auth/logout — Client discards the JWT; no server-side session state to invalidate */
exports.logout = (req, res) => {
  res.status(200).json({ success: true, message: 'Logged out successfully.' });
};
