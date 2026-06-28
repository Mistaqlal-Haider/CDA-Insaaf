const nodemailer = require('nodemailer');

/**
 * CDA-Insaaf Email Dispatcher (Nodemailer)
 * ─────────────────────────────────────────
 * Behavior:
 *  - If SMTP_HOST is set in .env → uses real Gmail SMTP (port 587 + STARTTLS).
 *  - If SMTP_HOST is NOT set     → creates a temporary Ethereal test account
 *    and logs the preview URL to the terminal so devs can inspect the email.
 *
 * Gmail Setup:
 *  1. Enable 2-Step Verification on your Google account.
 *  2. Generate an "App Password" at https://myaccount.google.com/apppasswords
 *  3. Set SMTP_USER = your-gmail@gmail.com
 *     Set SMTP_PASS = the-16-char-app-password (NOT your regular Gmail password)
 */

// ── Build & verify transporter on module load ─────────────────────────────────
let _transporterPromise = null;

async function getTransporter() {
  if (_transporterPromise) return _transporterPromise;

  _transporterPromise = (async () => {
    let transporter;

    if (process.env.SMTP_HOST) {
      // ── Production / real Gmail SMTP ────────────────────────────────────────
      const port   = parseInt(process.env.SMTP_PORT, 10) || 587;
      const secure = port === 465; // 465 → TLS from the start; 587 → STARTTLS

      console.log(`\n📧  SMTP: Connecting to ${process.env.SMTP_HOST}:${port} (secure=${secure})…`);

      transporter = nodemailer.createTransport({
        host:   process.env.SMTP_HOST,           // smtp.gmail.com
        port,                                    // 587 (STARTTLS) or 465 (TLS)
        secure,                                  // false for 587, true for 465
        auth: {
          user: process.env.SMTP_USER,           // your-gmail@gmail.com
          pass: process.env.SMTP_PASS,           // 16-char App Password
        },
        tls: {
          // Prevent self-signed cert errors on localhost during testing
          rejectUnauthorized: process.env.NODE_ENV === 'production',
        },
      });

      // ── Connection verification — runs once at server startup ───────────────
      try {
        await transporter.verify();
        console.log('✅  SMTP Server is ready to take messages.\n');
      } catch (verifyErr) {
        console.error('\n❌  SMTP CONFIGURATION ERROR — transporter.verify() failed:');
        console.error(`    Code   : ${verifyErr.code}`);
        console.error(`    Message: ${verifyErr.message}`);
        console.error('    Hint   : Check SMTP_USER / SMTP_PASS in .env.');
        console.error('    Note   : SMTP_PASS must be a Gmail App Password, NOT your account password.\n');
        // Don't crash the server — emails will fail gracefully per-request
      }

    } else {
      // ── Development fallback: dynamic Ethereal test account ─────────────────
      console.log('\n📧  SMTP_HOST not set — creating Ethereal test account for dev email…');
      const testAccount = await nodemailer.createTestAccount();
      transporter = nodemailer.createTransport({
        host:   testAccount.smtp.host,
        port:   testAccount.smtp.port,
        secure: testAccount.smtp.secure,
        auth: {
          user: testAccount.user,
          pass: testAccount.pass,
        },
      });
      console.log('✅  Ethereal test transporter ready. Emails will be visible at https://ethereal.email\n');
    }

    return transporter;
  })();

  return _transporterPromise;
}

// ── sendEmail helper ──────────────────────────────────────────────────────────
const sendEmail = async (options) => {
  const transporter = await getTransporter();

  const mailOptions = {
    from:    process.env.SMTP_FROM || '"CDA-Insaaf Portal" <noreply@cda.gov.pk>',
    to:      options.email,
    subject: options.subject,
    html:    options.html,
  };

  try {
    const info = await transporter.sendMail(mailOptions);

    if (!process.env.SMTP_HOST) {
      // Dev mode: log the Ethereal preview link
      console.log('\n────────── DEV EMAIL SENT ──────────');
      console.log(`  To      : ${options.email}`);
      console.log(`  Subject : ${options.subject}`);
      console.log(`  Preview : ${nodemailer.getTestMessageUrl(info)}`);
      console.log('────────────────────────────────────\n');
    } else {
      console.log(`✅  Email dispatched to ${options.email} [messageId: ${info.messageId}]`);
    }

    return info;

  } catch (smtpErr) {
    // ── Full SMTP error dump to terminal ──────────────────────────────────────
    console.error('\n🚨  SMTP DELIVERY FAILED:');
    console.error(`    Code    : ${smtpErr.code}`);
    console.error(`    Command : ${smtpErr.command}`);
    console.error(`    Message : ${smtpErr.message}`);
    console.error('    Stack   :', smtpErr.stack);
    console.error('\n    Common causes:');
    console.error('    • EAUTH        → Wrong SMTP_USER/SMTP_PASS. Use a Gmail App Password.');
    console.error('    • ECONNREFUSED → Firewall blocking port 587. Try port 465 with SMTP_SECURE=true.');
    console.error('    • ETIMEDOUT    → No network route to smtp.gmail.com from this machine.\n');

    // Re-throw so the controller can return a 500 to the client
    throw smtpErr;
  }
};

module.exports = sendEmail;
