import bcrypt from 'bcryptjs';
import { User } from '../models/User.js';
import { sendEmail } from '../config/mailer.js';
import { env } from '../config/env.js';
import {
  clearAuthCookie,
  createOneTimeToken,
  hashToken,
  setAuthCookie,
  signAuthToken,
} from '../utils/tokens.js';

const BCRYPT_ROUNDS = 10;

async function sendVerificationEmail(user, rawToken) {
  const verifyUrl = `${env.CLIENT_URL}/verify-email?token=${encodeURIComponent(rawToken)}`;
  await sendEmail({
    to: user.email,
    subject: 'Verify your SmartSplit email',
    text: `Hi ${user.name}, verify your email by opening: ${verifyUrl}`,
    html: `<p>Hi ${user.name},</p><p>Verify your SmartSplit email by clicking the link below:</p><p><a href="${verifyUrl}">Verify Email</a></p><p>This link expires in 24 hours.</p>`,
  });
}

export async function signup(req, res) {
  const { name, username, email, password } = req.body;

  const existing = await User.findOne({ $or: [{ email }, { username }] });
  if (existing) {
    const field = existing.email === email ? 'Email' : 'Username';
    return res.status(409).json({ error: `${field} is already registered` });
  }

  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
  const { raw, hash } = createOneTimeToken();

  const user = await User.create({
    name,
    username,
    email,
    passwordHash,
    emailVerifyTokenHash: hash,
    emailVerifyExpires: new Date(Date.now() + 24 * 60 * 60 * 1000),
  });

  await sendVerificationEmail(user, raw);

  const token = signAuthToken(user._id);
  setAuthCookie(res, token);

  return res.status(201).json({
    user: user.toSafeJSON(),
    message: 'Account created! Please check your email to verify your address.',
  });
}

export async function login(req, res) {
  const { email, password } = req.body;
  const user = await User.findOne({ email });
  if (!user) {
    return res.status(401).json({ error: 'Invalid email or password' });
  }

  const match = await bcrypt.compare(password, user.passwordHash);
  if (!match) {
    return res.status(401).json({ error: 'Invalid email or password' });
  }

  const token = signAuthToken(user._id);
  setAuthCookie(res, token);
  return res.json({ user: user.toSafeJSON() });
}

export async function logout(_req, res) {
  clearAuthCookie(res);
  return res.json({ message: 'Logged out' });
}

export async function me(req, res) {
  return res.json({ user: req.user.toSafeJSON() });
}

export async function verifyEmail(req, res) {
  const { token } = req.body;
  const hash = hashToken(token);
  const user = await User.findOne({
    emailVerifyTokenHash: hash,
    emailVerifyExpires: { $gt: new Date() },
  });

  if (!user) {
    return res.status(400).json({ error: 'Verification link is invalid or has expired' });
  }

  user.isEmailVerified = true;
  user.emailVerifyTokenHash = null;
  user.emailVerifyExpires = null;
  await user.save();

  return res.json({
    message: 'Email verified successfully!',
    user: user.toSafeJSON(),
  });
}

export async function resendVerification(req, res) {
  const user = await User.findOne({ email: req.body.email });
  if (user && !user.isEmailVerified) {
    const { raw, hash } = createOneTimeToken();
    user.emailVerifyTokenHash = hash;
    user.emailVerifyExpires = new Date(Date.now() + 24 * 60 * 60 * 1000);
    await user.save();
    await sendVerificationEmail(user, raw);
  }
  return res.json({
    message: 'If an unverified account exists for that email, a verification link has been sent.',
  });
}

export async function forgotPassword(req, res) {
  const user = await User.findOne({ email: req.body.email });
  if (user) {
    const { raw, hash } = createOneTimeToken();
    user.resetPasswordTokenHash = hash;
    user.resetPasswordExpires = new Date(Date.now() + 15 * 60 * 1000);
    await user.save();

    const resetUrl = `${env.CLIENT_URL}/reset-password?token=${encodeURIComponent(raw)}`;
    try {
      await sendEmail({
        to: user.email,
        subject: 'Reset your SmartSplit password',
        text: `Reset your password here: ${resetUrl} (expires in 15 minutes).`,
        html: `<p>Hi ${user.name},</p><p>Reset your SmartSplit password using the link below:</p><p><a href="${resetUrl}">Reset Password</a></p><p>This link expires in 15 minutes and can be used only once.</p>`,
      });
    } catch (err) {
      return res.status(502).json({ error: err.message || 'Could not send reset email.' });
    }
  }
  return res.json({
    message: 'If an account exists for that email, a password reset link has been sent.',
  });
}

export async function resetPassword(req, res) {
  const { token, password } = req.body;
  const hash = hashToken(token);
  const user = await User.findOne({
    resetPasswordTokenHash: hash,
    resetPasswordExpires: { $gt: new Date() },
  });

  if (!user) {
    return res.status(400).json({ error: 'Reset link is invalid or has expired' });
  }

  user.passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
  user.resetPasswordTokenHash = null;
  user.resetPasswordExpires = null;
  await user.save();

  return res.json({ message: 'Password updated successfully. You can now log in.' });
}
