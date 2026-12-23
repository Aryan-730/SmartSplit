import nodemailer from 'nodemailer';
import { env } from './env.js';

let transporter = null;

function getTransporter() {
  if (transporter) return transporter;
  if (env.SMTP_HOST && env.SMTP_USER) {
    transporter = nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_PORT === 465,
      auth: { user: env.SMTP_USER, pass: env.SMTP_PASS },
    });
  }
  return transporter;
}

export async function sendEmail({ to, subject, html, text }) {
  const tx = getTransporter();
  if (!tx) {
    console.log('\n[DEV EMAIL FALLBACK]');
    console.log('To:', to);
    console.log('Subject:', subject);
    console.log('Body:', text || html);
    console.log('[/DEV EMAIL FALLBACK]\n');
    return { mocked: true };
  }

  try {
    return await tx.sendMail({ from: env.SMTP_FROM, to, subject, html, text });
  } catch (err) {
    // Log reason only — never log SMTP credentials
    console.error('[EMAIL ERROR]', err?.code || 'SEND_FAILED', err?.message || 'Unknown mail error');
    const safeErr = new Error('Could not send email right now. Please try again later.');
    safeErr.status = 502;
    throw safeErr;
  }
}
