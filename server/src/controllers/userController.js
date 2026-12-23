import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { User } from '../models/User.js';
import { Membership } from '../models/Membership.js';
import { Notification } from '../models/Notification.js';
import { AuditLog } from '../models/AuditLog.js';
import { Expense } from '../models/Expense.js';
import { Payment } from '../models/Payment.js';
import { Friendship } from '../models/Friendship.js';
import { sendEmail } from '../config/mailer.js';
import { env } from '../config/env.js';
import { getUserRoomBalances } from '../utils/balances.js';
import { clearAuthCookie, createOneTimeToken } from '../utils/tokens.js';

export async function updateUpi(req, res) {
  const { upiId } = req.body;
  const previousUpi = req.user.upiId || '';

  if (previousUpi === upiId) {
    return res.json({ user: req.user.toSafeJSON(), message: 'UPI ID unchanged.' });
  }

  req.user.upiId = upiId;
  await req.user.save();

  // Notify all active roommates in every room the user belongs to
  const myMemberships = await Membership.find({ userId: req.user._id, status: 'active' }).lean();
  const roomIds = myMemberships.map((m) => m.roomId);

  if (roomIds.length > 0) {
    const roommateMemberships = await Membership.find({
      roomId: { $in: roomIds },
      userId: { $ne: req.user._id },
      status: 'active',
    }).lean();

    const message = upiId
      ? `${req.user.name} updated their UPI ID to ${upiId}`
      : `${req.user.name} removed their UPI ID`;

    if (roommateMemberships.length > 0) {
      await Notification.insertMany(
        roommateMemberships.map((rm) => ({
          userId: rm.userId,
          roomId: rm.roomId,
          type: 'upi_changed',
          message,
          meta: { changedBy: req.user._id },
        }))
      );
    }

    await AuditLog.insertMany(
      roomIds.map((roomId) => ({
        roomId,
        actorId: req.user._id,
        entityType: 'user',
        entityId: req.user._id,
        action: 'UPI_UPDATED',
        before: { upiId: previousUpi },
        after: { upiId },
      }))
    );
  }

  return res.json({
    user: req.user.toSafeJSON(),
    message: roomIds.length > 0
      ? 'UPI ID updated and roommates have been alerted.'
      : 'UPI ID updated.',
  });
}

export async function listNotifications(req, res) {
  const [notifications, pendingFriendRequestsCount] = await Promise.all([
    Notification.find({ userId: req.user._id })
      .sort({ createdAt: -1 })
      .limit(50)
      .lean(),
    Friendship.countDocuments({ recipientId: req.user._id, status: 'pending' }),
  ]);

  const unreadCount = notifications.filter((n) => !n.isRead).length;
  return res.json({ notifications, unreadCount, pendingFriendRequestsCount });
}

export async function markNotificationRead(req, res) {
  const note = await Notification.findOneAndUpdate(
    { _id: req.params.id, userId: req.user._id },
    { isRead: true },
    { new: true }
  );
  if (!note) {
    return res.status(404).json({ error: 'Notification not found' });
  }
  return res.json({ notification: note });
}

export async function markAllNotificationsRead(req, res) {
  await Notification.updateMany({ userId: req.user._id, isRead: false }, { isRead: true });
  return res.json({ message: 'All notifications marked as read.' });
}

export async function updateProfile(req, res) {
  const {
    name,
    username,
    email,
    currentPassword,
    avatar,
    upiId,
    contactNumber,
    shareContactNumber,
  } = req.body;

  // Check unique username
  if (username !== undefined && username !== req.user.username) {
    const taken = await User.findOne({ username, _id: { $ne: req.user._id } });
    if (taken) {
      return res.status(409).json({ error: 'Username is already taken' });
    }
    req.user.username = username;
  }

  let emailChanged = false;
  if (email !== undefined && email !== req.user.email) {
    if (!currentPassword) {
      return res.status(400).json({ error: 'Current password is required to change your email' });
    }
    const ok = await bcrypt.compare(currentPassword, req.user.passwordHash);
    if (!ok) {
      return res.status(401).json({ error: 'Current password is incorrect' });
    }
    const taken = await User.findOne({ email, _id: { $ne: req.user._id } });
    if (taken) {
      return res.status(409).json({ error: 'Email is already registered' });
    }
    req.user.email = email;
    req.user.isEmailVerified = false;
    emailChanged = true;
  }

  if (name !== undefined) req.user.name = name;
  if (avatar !== undefined) req.user.avatar = avatar;
  if (contactNumber !== undefined) req.user.contactNumber = contactNumber;
  if (shareContactNumber !== undefined) req.user.shareContactNumber = shareContactNumber;
  if (upiId !== undefined) req.user.upiId = upiId;

  let verificationSent = false;
  if (emailChanged) {
    const { raw, hash } = createOneTimeToken();
    req.user.emailVerifyTokenHash = hash;
    req.user.emailVerifyExpires = new Date(Date.now() + 24 * 60 * 60 * 1000);
    await req.user.save();

    const verifyUrl = `${env.CLIENT_URL}/verify-email?token=${encodeURIComponent(raw)}`;
    try {
      await sendEmail({
        to: req.user.email,
        subject: 'Verify your new SmartSplit email',
        text: `Hi ${req.user.name}, verify your new email by opening: ${verifyUrl}`,
        html: `<p>Hi ${req.user.name},</p><p>Verify your new SmartSplit email by clicking the link below:</p><p><a href="${verifyUrl}">Verify Email</a></p>`,
      });
      verificationSent = true;
    } catch (err) {
      return res.status(502).json({
        error: err.message || 'Email updated, but could not send verification link.',
      });
    }
  } else {
    await req.user.save();
  }

  return res.json({
    user: req.user.toSafeJSON(),
    message: emailChanged && verificationSent
      ? 'Profile updated. Please verify your new email using the link sent to your inbox.'
      : 'Profile updated.',
  });
}

export async function deleteAccount(req, res) {
  const memberships = await Membership.find({ userId: req.user._id, status: 'active' }).lean();
  const roomIds = memberships.map((m) => m.roomId);

  // Block account deletion while the user has any unpaid dues across group or direct rooms
  for (const roomId of roomIds) {
    const [expenses, payments] = await Promise.all([
      Expense.find({ roomId, isDeleted: false }).lean(),
      Payment.find({ roomId }).lean(),
    ]);
    const balances = getUserRoomBalances(req.user._id, expenses, payments);
    if (balances.totalYouOwePaise > 0) {
      return res.status(400).json({
        error: 'Cannot delete account while you have unpaid dues. Please settle them first.',
      });
    }
  }

  // Anonymize personal details while keeping shared expense/payment history under "Deleted user"
  const suffix = crypto.randomBytes(6).toString('hex');
  req.user.name = 'Deleted user';
  req.user.username = `deleted_${suffix}`;
  req.user.email = `deleted_${suffix}@deleted.local`;
  req.user.avatar = '';
  req.user.upiId = '';
  req.user.contactNumber = '';
  req.user.shareContactNumber = false;
  req.user.passwordHash = crypto.randomBytes(32).toString('hex');
  req.user.isDeleted = true;
  req.user.deletedAt = new Date();
  await req.user.save();

  clearAuthCookie(res);
  return res.json({
    message: 'Account deleted. Personal details removed and shared history kept as "Deleted user".',
  });
}
