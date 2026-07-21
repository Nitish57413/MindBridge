const nodemailer = require('nodemailer');
const { env } = require('../config/env');

/**
 * Create a nodemailer transport.
 * Falls back to console logging in dev when SMTP isn't configured.
 */
function getTransport() {
  if (!env.SMTP_HOST || env.SMTP_HOST === 'REPLACE_ME') {
    // Dev stub: log emails to console instead of sending
    return null;
  }
  return nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: Number(env.SMTP_PORT) || 587,
    secure: false,
    auth: { user: env.SMTP_USER, pass: env.SMTP_PASS },
  });
}

async function sendEmail({ to, subject, html }) {
  const transport = getTransport();

  if (!transport) {
    // Dev mode — log to console so developers can copy the link
    console.info('\n📧  [DEV EMAIL — not sent]');
    console.info(`  To:      ${to}`);
    console.info(`  Subject: ${subject}`);
    console.info(`  Body:    ${html.replace(/<[^>]+>/g, ' ')}\n`);
    return;
  }

  await transport.sendMail({
    from: env.EMAIL_FROM || 'MindBridge <noreply@mindbridge.app>',
    to,
    subject,
    html,
  });
}

async function sendVerificationEmail(to, token) {
  const url = `${env.CLIENT_ORIGIN}/verify-email/${token}`;
  await sendEmail({
    to,
    subject: 'Verify your MindBridge account',
    html: `
      <div style="font-family: 'Plus Jakarta Sans', sans-serif; max-width: 480px; margin: 0 auto; padding: 32px; background: #fbf9f4; border-radius: 16px;">
        <h1 style="color: #004782; font-size: 24px; margin-bottom: 8px;">Welcome to MindBridge 💙</h1>
        <p style="color: #424751; font-size: 16px; line-height: 24px;">
          Please verify your email address to activate your account.
        </p>
        <a href="${url}" style="display: inline-block; margin-top: 24px; padding: 14px 32px; background: #004782; color: white; border-radius: 9999px; text-decoration: none; font-weight: 600; font-size: 16px;">
          Verify Email
        </a>
        <p style="color: #727782; font-size: 14px; margin-top: 24px;">
          This link expires in 24 hours. If you didn't create an account, you can safely ignore this email.
        </p>
      </div>
    `,
  });
}

async function sendPasswordResetEmail(to, token) {
  const url = `${env.CLIENT_ORIGIN}/reset-password/${token}`;
  await sendEmail({
    to,
    subject: 'Reset your MindBridge password',
    html: `
      <div style="font-family: 'Plus Jakarta Sans', sans-serif; max-width: 480px; margin: 0 auto; padding: 32px; background: #fbf9f4; border-radius: 16px;">
        <h1 style="color: #004782; font-size: 24px; margin-bottom: 8px;">Password Reset Request</h1>
        <p style="color: #424751; font-size: 16px; line-height: 24px;">
          We received a request to reset your password. Click the button below to continue.
        </p>
        <a href="${url}" style="display: inline-block; margin-top: 24px; padding: 14px 32px; background: #004782; color: white; border-radius: 9999px; text-decoration: none; font-weight: 600; font-size: 16px;">
          Reset Password
        </a>
        <p style="color: #727782; font-size: 14px; margin-top: 24px;">
          This link expires in 10 minutes. If you didn't request a password reset, please ignore this email.
        </p>
      </div>
    `,
  });
}

module.exports = { sendVerificationEmail, sendPasswordResetEmail };
