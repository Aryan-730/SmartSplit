import { Expense } from '../models/Expense.js';
import { Payment } from '../models/Payment.js';
import { Membership } from '../models/Membership.js';
import { Notification } from '../models/Notification.js';
import { AuditLog } from '../models/AuditLog.js';
import { getMaxPayableAmount } from '../utils/balances.js';
import { formatINR } from '../utils/money.js';

export async function createPayment(req, res) {
  const { roomId } = req.params;
  const { toUserId, amountPaise, method, note } = req.body;

  if (String(toUserId) === String(req.user._id)) {
    return res.status(400).json({ error: 'You cannot record a payment to yourself' });
  }

  const receiverMembership = await Membership.findOne({
    roomId,
    userId: toUserId,
    status: 'active',
  });
  if (!receiverMembership) {
    return res.status(400).json({ error: 'Receiver must be an active member of this room' });
  }

  const expenses = await Expense.find({ roomId, isDeleted: false }).lean();
  const payments = await Payment.find({ roomId }).lean();
  const maxPayable = getMaxPayableAmount(req.user._id, toUserId, expenses, payments);

  if (maxPayable <= 0) {
    return res.status(400).json({
      error: 'You have no remaining balance payable to this member (check pending payments).',
    });
  }
  if (amountPaise > maxPayable) {
    return res.status(400).json({
      error: `Amount exceeds maximum allowed (${formatINR(maxPayable)}).`,
    });
  }

  const payment = await Payment.create({
    roomId,
    fromUserId: req.user._id,
    toUserId,
    amountPaise,
    method: method || 'upi',
    note: note || '',
    status: 'pending',
  });

  await Notification.create({
    userId: toUserId,
    roomId,
    type: 'payment_pending',
    message: `${req.user.name} says they paid you ${formatINR(amountPaise)}. Please confirm or dispute.`,
    meta: { paymentId: payment._id },
  });

  await AuditLog.create({
    roomId,
    actorId: req.user._id,
    entityType: 'payment',
    entityId: payment._id,
    action: 'PAYMENT_CREATED',
    after: { toUserId, amountPaise, method, status: 'pending' },
  });

  return res.status(201).json({
    payment,
    message: 'Payment recorded as Pending. Waiting for receiver confirmation.',
  });
}

export async function confirmPayment(req, res) {
  const { roomId, paymentId } = req.params;
  const payment = await Payment.findOne({ _id: paymentId, roomId });
  if (!payment) return res.status(404).json({ error: 'Payment not found' });
  if (String(payment.toUserId) !== String(req.user._id)) {
    return res.status(403).json({ error: 'Only the receiver can confirm this payment' });
  }
  if (payment.status !== 'pending') {
    return res.status(400).json({ error: `Cannot confirm a ${payment.status} payment` });
  }

  payment.status = 'confirmed';
  payment.respondedAt = new Date();
  await payment.save();

  await Notification.create({
    userId: payment.fromUserId,
    roomId,
    type: 'payment_confirmed',
    message: `${req.user.name} confirmed your payment of ${formatINR(payment.amountPaise)}.`,
    meta: { paymentId: payment._id, amountPaise: payment.amountPaise },
  });

  await AuditLog.create({
    roomId,
    actorId: req.user._id,
    entityType: 'payment',
    entityId: payment._id,
    action: 'PAYMENT_CONFIRMED',
    before: { status: 'pending' },
    after: { status: 'confirmed' },
  });

  return res.json({ payment, message: 'Payment confirmed. Balances updated.' });
}

export async function disputePayment(req, res) {
  const { roomId, paymentId } = req.params;
  const payment = await Payment.findOne({ _id: paymentId, roomId });
  if (!payment) return res.status(404).json({ error: 'Payment not found' });
  if (String(payment.toUserId) !== String(req.user._id)) {
    return res.status(403).json({ error: 'Only the receiver can dispute this payment' });
  }
  if (payment.status !== 'pending') {
    return res.status(400).json({ error: `Cannot dispute a ${payment.status} payment` });
  }

  payment.status = 'disputed';
  payment.respondedAt = new Date();
  await payment.save();

  await Notification.create({
    userId: payment.fromUserId,
    roomId,
    type: 'payment_disputed',
    message: `${req.user.name} disputed your payment of ${formatINR(payment.amountPaise)}.`,
    meta: { paymentId: payment._id },
  });

  await AuditLog.create({
    roomId,
    actorId: req.user._id,
    entityType: 'payment',
    entityId: payment._id,
    action: 'PAYMENT_DISPUTED',
    before: { status: 'pending' },
    after: { status: 'disputed' },
  });

  return res.json({ payment, message: 'Payment marked as Disputed.' });
}

export async function cancelPayment(req, res) {
  const { roomId, paymentId } = req.params;
  const payment = await Payment.findOne({ _id: paymentId, roomId });
  if (!payment) return res.status(404).json({ error: 'Payment not found' });
  if (String(payment.fromUserId) !== String(req.user._id)) {
    return res.status(403).json({ error: 'Only the payer can cancel this payment' });
  }
  if (payment.status !== 'pending') {
    return res.status(400).json({ error: 'Only pending payments can be cancelled' });
  }

  payment.status = 'cancelled';
  payment.respondedAt = new Date();
  await payment.save();

  await AuditLog.create({
    roomId,
    actorId: req.user._id,
    entityType: 'payment',
    entityId: payment._id,
    action: 'PAYMENT_CANCELLED',
    before: { status: 'pending' },
    after: { status: 'cancelled' },
  });

  return res.json({ payment, message: 'Payment cancelled.' });
}

export async function sendReminder(req, res) {
  const { roomId } = req.params;
  const { toUserId, message } = req.body;
  await Notification.create({
    userId: toUserId,
    roomId,
    type: 'payment_reminder',
    message: message || `Reminder from ${req.user.name} to settle your pending balance.`,
  });
  return res.json({ message: 'Reminder sent.' });
}

export async function getRoomHistory(req, res) {
  const { roomId } = req.params;
  const payments = await Payment.find({ roomId })
    .populate('fromUserId', 'name username')
    .populate('toUserId', 'name username')
    .sort({ createdAt: -1 })
    .lean();

  const items = payments.map((p) => {
    const fromName = p.fromUserId?.name || 'Member';
    const toName = p.toUserId?.name || 'Member';
    const createdAt = new Date(p.createdAt);
    return {
      id: p._id,
      type: 'payment',
      text: `${fromName} paid ${toName} ${formatINR(p.amountPaise)}`,
      amountPaise: p.amountPaise,
      method: p.method,
      status: p.status,
      date: createdAt.toISOString().slice(0, 10),
      time: createdAt.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }),
      createdAt: p.createdAt,
      canCancel: p.status === 'pending' && String(p.fromUserId?._id) === String(req.user._id),
    };
  });

  return res.json({ items });
}
