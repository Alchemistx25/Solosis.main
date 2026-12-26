import nodemailer from 'nodemailer';
import { CONTACT_EMAIL, SITE_NAME } from '@/lib/site';

function stripHeaderBreaks(value) {
  return String(value || '').replace(/[\r\n]+/g, ' ').trim();
}

export function isSmtpConfigured() {
  return Boolean(
    process.env.SMTP_HOST?.trim() &&
      process.env.SMTP_USER?.trim() &&
      process.env.SMTP_PASS,
  );
}

function getTransportConfig() {
  const host = process.env.SMTP_HOST.trim();
  const rawPort = Number(process.env.SMTP_PORT || 465);
  const port = Number.isInteger(rawPort) && rawPort > 0 && rawPort <= 65535 ? rawPort : 465;
  const secureEnv = process.env.SMTP_SECURE?.trim().toLowerCase();
  const secure =
    secureEnv === 'true' ? true : secureEnv === 'false' ? false : port === 465;

  return {
    host,
    port,
    secure,
    auth: {
      user: process.env.SMTP_USER.trim(),
      pass: process.env.SMTP_PASS,
    },
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000,
  };
}

export async function sendBriefEmail({ name, email, subject, text }) {
  if (!isSmtpConfigured()) {
    const error = new Error('SMTP is not configured.');
    error.code = 'SMTP_NOT_CONFIGURED';
    throw error;
  }

  const transporter = nodemailer.createTransport(getTransportConfig());
  const from = stripHeaderBreaks(
    process.env.SMTP_FROM || `${SITE_NAME} <${process.env.SMTP_USER.trim()}>`,
  );
  const to = stripHeaderBreaks(process.env.CONTACT_TO_EMAIL || CONTACT_EMAIL);
  const safeReplyTo = stripHeaderBreaks(email);
  const safeName = stripHeaderBreaks(name);
  const safeSubject = stripHeaderBreaks(subject);

  await transporter.sendMail({
    from,
    to,
    replyTo: safeName ? `"${safeName.replace(/"/g, '')}" <${safeReplyTo}>` : safeReplyTo,
    subject: safeSubject,
    text,
  });
}
