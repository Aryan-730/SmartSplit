import dotenv from 'dotenv';
dotenv.config();

const isProduction = (process.env.NODE_ENV || 'development') === 'production';
const rawClientUrl =
  process.env.CLIENT_URL ||
  (isProduction ? 'https://smartsplit-theta.vercel.app' : 'http://localhost:5173');

export const env = {
  NODE_ENV: process.env.NODE_ENV || 'development',
  PORT: Number(process.env.PORT || 5000),
  MONGODB_URI: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/smartsplit',
  JWT_SECRET: process.env.JWT_SECRET || 'dev-only-secret-change-in-env',
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || '7d',
  CLIENT_URL: rawClientUrl.replace(/\/+$/, ''),
  SMTP_HOST: process.env.SMTP_HOST || '',
  SMTP_PORT: Number(process.env.SMTP_PORT || 587),
  SMTP_USER: process.env.SMTP_USER || '',
  SMTP_PASS: process.env.SMTP_PASS || '',
  SMTP_FROM: process.env.SMTP_FROM || 'SmartSplit <no-reply@smartsplit.local>',
};
