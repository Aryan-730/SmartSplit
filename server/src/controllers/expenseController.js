import { Expense } from '../models/Expense.js';
import { Membership } from '../models/Membership.js';
import { AuditLog } from '../models/AuditLog.js';
import { Room } from '../models/Room.js';
import { User } from '../models/User.js';
import { Notification } from '../models/Notification.js';
import { computeEqualSplit, computeCustomSplit, formatINR } from '../utils/money.js';

async function getActiveMemberIds(roomId) {
  const active = await Membership.find({ roomId, status: 'active' }).select('userId').lean();
  return active.map((m) => String(m.userId));
}

function buildSplits(splitType, amountPaise, activeIds, customSplits) {
  if (splitType === 'equal') {
    return computeEqualSplit(amountPaise, activeIds);
  }
  if (!Array.isArray(customSplits) || customSplits.length === 0) {
    throw new Error('Select at least one member for a custom split');
  }
  for (const entry of customSplits) {
    if (!activeIds.includes(String(entry.userId))) {
      throw new Error('Split members must be active members of the room');
    }
  }
  return computeCustomSplit(amountPaise, customSplits);
}

export async function listExpenses(req, res) {
  const { roomId } = req.params;
  const expenses = await Expense.find({ roomId, isDeleted: false })
    .populate('paidBy', 'name username')
    .populate('createdBy', 'name username')
    .populate('splits.userId', 'name username')
    .sort({ date: -1, createdAt: -1 })
    .lean();

  const logs = await AuditLog.find({
    roomId,
    entityType: 'expense',
  })
    .populate('actorId', 'name username')
    .sort({ createdAt: -1 })
    .lean();

  return res.json({ expenses, editLogs: logs });
}

export async function createExpense(req, res) {
  try {
    const { roomId } = req.params;
    const { title, amountPaise, paidBy, date, category, splitType, customSplits } = req.body;
    const activeIds = await getActiveMemberIds(roomId);

    if (!activeIds.includes(String(paidBy))) {
      return res.status(400).json({ error: 'Payer must be an active member of this room' });
    }

    const splits = buildSplits(splitType, amountPaise, activeIds, customSplits);

    const expense = await Expense.create({
      roomId,
      title,
      amountPaise,
      paidBy,
      createdBy: req.user._id,
      date: date ? new Date(date) : new Date(),
      category: category || 'General',
      splitType,
      splits,
    });

    await AuditLog.create({
      roomId,
      actorId: req.user._id,
      entityType: 'expense',
      entityId: expense._id,
      action: 'EXPENSE_CREATED',
      after: { title, amountPaise, paidBy, category, splitType, splits },
    });

    // Notify members who owe money on this expense (never notify creator about their own share)
    const [room, payer] = await Promise.all([
      Room.findById(roomId).select('name type').lean(),
      User.findById(paidBy).select('name').lean(),
    ]);
    const roomLabel = room?.type === 'direct' ? 'Direct' : room?.name || 'Room';
    const payerName = payer?.name || 'Member';
    const shareNotifications = splits
      .filter(
        (s) =>
          s.amountPaise > 0 &&
          String(s.userId) !== String(paidBy) &&
          String(s.userId) !== String(req.user._id)
      )
      .map((s) => ({
        userId: s.userId,
        roomId,
        type: 'expense_share',
        message: `Pay ${payerName} ${formatINR(s.amountPaise)} (${roomLabel})`,
        meta: { expenseId: expense._id, roomType: room?.type || 'group' },
      }));

    if (shareNotifications.length > 0) {
      await Notification.insertMany(shareNotifications);
    }

    return res.status(201).json({ expense, message: 'Expense added.' });
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }
}

export async function updateExpense(req, res) {
  try {
    const { roomId, expenseId } = req.params;
    const expense = await Expense.findOne({ _id: expenseId, roomId, isDeleted: false });
    if (!expense) return res.status(404).json({ error: 'Expense not found' });

    const isCreator = String(expense.createdBy) === String(req.user._id);
    const isAdmin = req.membership.role === 'admin';
    if (!isCreator && !isAdmin) {
      return res.status(403).json({ error: 'Only the creator or room admin can edit this expense' });
    }

    const before = {
      title: expense.title,
      amountPaise: expense.amountPaise,
      paidBy: expense.paidBy,
      date: expense.date,
      category: expense.category,
      splitType: expense.splitType,
      splits: expense.splits,
    };

    const activeIds = await getActiveMemberIds(roomId);
    const nextAmount = req.body.amountPaise ?? expense.amountPaise;
    const nextPaidBy = req.body.paidBy ?? String(expense.paidBy);
    const nextSplitType = req.body.splitType ?? expense.splitType;

    if (!activeIds.includes(String(nextPaidBy))) {
      return res.status(400).json({ error: 'Payer must be an active member of this room' });
    }

    if (req.body.splitType || req.body.amountPaise || req.body.customSplits) {
      expense.splits = buildSplits(
        nextSplitType,
        nextAmount,
        activeIds,
        req.body.customSplits
      );
    }

    if (req.body.title !== undefined) expense.title = req.body.title;
    if (req.body.category !== undefined) expense.category = req.body.category;
    if (req.body.date !== undefined) expense.date = new Date(req.body.date);
    expense.amountPaise = nextAmount;
    expense.paidBy = nextPaidBy;
    expense.splitType = nextSplitType;
    await expense.save();

    await AuditLog.create({
      roomId,
      actorId: req.user._id,
      entityType: 'expense',
      entityId: expense._id,
      action: 'EXPENSE_UPDATED',
      before,
      after: {
        title: expense.title,
        amountPaise: expense.amountPaise,
        paidBy: expense.paidBy,
        date: expense.date,
        category: expense.category,
        splitType: expense.splitType,
        splits: expense.splits,
      },
    });

    return res.json({ expense, message: 'Expense updated and logged.' });
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }
}

export async function deleteExpense(req, res) {
  const { roomId, expenseId } = req.params;
  const expense = await Expense.findOne({ _id: expenseId, roomId, isDeleted: false });
  if (!expense) return res.status(404).json({ error: 'Expense not found' });

  const isCreator = String(expense.createdBy) === String(req.user._id);
  const isAdmin = req.membership.role === 'admin';
  if (!isCreator && !isAdmin) {
    return res.status(403).json({ error: 'Only the creator or room admin can delete this expense' });
  }

  expense.isDeleted = true;
  await expense.save();

  await AuditLog.create({
    roomId,
    actorId: req.user._id,
    entityType: 'expense',
    entityId: expense._id,
    action: 'EXPENSE_DELETED',
    before: { title: expense.title, amountPaise: expense.amountPaise },
  });

  return res.json({ message: 'Expense deleted and logged.' });
}
