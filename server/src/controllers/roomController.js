import crypto from 'crypto';
import { Room } from '../models/Room.js';
import { Membership } from '../models/Membership.js';
import { Expense } from '../models/Expense.js';
import { Payment } from '../models/Payment.js';
import { AuditLog } from '../models/AuditLog.js';
import { Notification } from '../models/Notification.js';
import { Friendship } from '../models/Friendship.js';
import { getUserRoomBalances } from '../utils/balances.js';

function generateJoinCode() {
  return crypto.randomBytes(4).toString('hex').toUpperCase();
}

export async function listMyRooms(req, res) {
  const myMemberships = await Membership.find({
    userId: req.user._id,
    status: 'active',
  })
    .populate('roomId', 'name type createdAt')
    .lean();

  // Keep private 2-member "direct" rooms out of My Rooms
  const groupMemberships = myMemberships.filter((m) => m.roomId && m.roomId.type !== 'direct');
  const roomIds = groupMemberships.map((m) => m.roomId._id);

  const memberCounts = await Membership.aggregate([
    { $match: { roomId: { $in: roomIds }, status: 'active' } },
    { $group: { _id: '$roomId', count: { $sum: 1 } } },
  ]);
  const countMap = new Map(memberCounts.map((c) => [String(c._id), c.count]));

  const pendingConfirmations = await Payment.find({
    roomId: { $in: roomIds },
    toUserId: req.user._id,
    status: 'pending',
  })
    .populate('fromUserId', 'name username')
    .populate('roomId', 'name')
    .sort({ createdAt: -1 })
    .lean();

  const rooms = groupMemberships.map((m) => ({
      id: m.roomId._id,
      name: m.roomId.name,
      role: m.role,
      memberCount: countMap.get(String(m.roomId._id)) || 1,
    }));

  // Left rooms (voluntary leave only -> eligible for instant rejoin)
  const leftMemberships = await Membership.find({
    userId: req.user._id,
    status: 'left',
  })
    .populate('roomId', 'name type')
    .lean();
  const leftRooms = leftMemberships
    .filter((m) => m.roomId && m.roomId.type !== 'direct')
    .map((m) => ({
      id: m.roomId._id,
      name: m.roomId.name,
      leftAt: m.leftAt,
    }));

  // Compute "To pay" total & per-person breakdown across ALL rooms (group + direct)
  const allRoomIds = myMemberships.map((m) => m.roomId?._id).filter(Boolean);
  const perPersonMap = new Map();
  let totalToPayPaise = 0;

  if (allRoomIds.length > 0) {
    const [allExpenses, allPayments, allMembers] = await Promise.all([
      Expense.find({ roomId: { $in: allRoomIds }, isDeleted: false }).lean(),
      Payment.find({ roomId: { $in: allRoomIds } }).lean(),
      Membership.find({ roomId: { $in: allRoomIds }, status: 'active' })
        .populate('userId', 'name isDeleted')
        .lean(),
    ]);

    const nameMap = new Map();
    for (const mem of allMembers) {
      if (mem.userId) {
        nameMap.set(
          String(mem.userId._id),
          mem.userId.isDeleted ? 'Deleted user' : mem.userId.name
        );
      }
    }

    for (const rId of allRoomIds) {
      const rStr = String(rId);
      const rExp = allExpenses.filter((e) => String(e.roomId) === rStr);
      const rPay = allPayments.filter((p) => String(p.roomId) === rStr);
      const b = getUserRoomBalances(req.user._id, rExp, rPay);
      for (const owed of b.youOwe) {
        const uid = String(owed.userId);
        totalToPayPaise += owed.amountPaise;
        const prev = perPersonMap.get(uid) || {
          userId: uid,
          name: nameMap.get(uid) || 'Member',
          amountPaise: 0,
        };
        prev.amountPaise += owed.amountPaise;
        perPersonMap.set(uid, prev);
      }
    }
  }

  return res.json({
    rooms,
    leftRooms,
    toPaySummary: {
      totalPaise: totalToPayPaise,
      byPerson: [...perPersonMap.values()].sort((a, b) => b.amountPaise - a.amountPaise),
    },
    pendingConfirmations: pendingConfirmations.map((p) => ({
      id: p._id,
      roomId: p.roomId?._id,
      roomName: p.roomId?.name,
      fromUser: p.fromUserId,
      amountPaise: p.amountPaise,
      method: p.method,
      createdAt: p.createdAt,
    })),
    pendingConfirmationsCount: pendingConfirmations.length,
  });
}

export async function createRoom(req, res) {
  const joinCode = req.body.joinCode || generateJoinCode();
  const exists = await Room.findOne({ joinCode });
  if (exists) {
    return res.status(409).json({ error: 'That join code is already in use. Try another.' });
  }

  const room = await Room.create({
    name: req.body.name,
    joinCode,
    createdBy: req.user._id,
  });

  await Membership.create({
    roomId: room._id,
    userId: req.user._id,
    role: 'admin',
    status: 'active',
    joinedAt: new Date(),
  });

  await AuditLog.create({
    roomId: room._id,
    actorId: req.user._id,
    entityType: 'room',
    entityId: room._id,
    action: 'ROOM_CREATED',
    after: { name: room.name },
  });

  return res.status(201).json({
    room: { id: room._id, name: room.name, joinCode: room.joinCode, role: 'admin', memberCount: 1 },
  });
}

export async function requestJoinRoom(req, res) {
  const room = await Room.findOne({ joinCode: req.body.joinCode });
  if (!room) {
    return res.status(404).json({ error: 'Invalid join code' });
  }

  const existing = await Membership.findOne({ roomId: room._id, userId: req.user._id });
  if (existing) {
    if (existing.status === 'active') {
      return res.status(409).json({ error: 'You are already a member of this room' });
    }
    if (existing.status === 'pending') {
      return res.status(409).json({ error: 'Your join request is already awaiting admin approval' });
    }
    existing.status = 'pending';
    existing.role = 'member';
    await existing.save();
  } else {
    await Membership.create({
      roomId: room._id,
      userId: req.user._id,
      role: 'member',
      status: 'pending',
    });
  }

  const admin = await Membership.findOne({ roomId: room._id, role: 'admin', status: 'active' });
  if (admin) {
    await Notification.create({
      userId: admin.userId,
      roomId: room._id,
      type: 'join_request',
      message: `${req.user.name} requested to join ${room.name}`,
      meta: { requesterId: req.user._id },
    });
  }

  return res.status(201).json({
    message: `Join request sent for "${room.name}". Waiting for admin approval.`,
  });
}

export async function getRoomDetails(req, res) {
  const { roomId } = req.params;
  const room = await Room.findById(roomId).lean();
  if (!room) return res.status(404).json({ error: 'Room not found' });

  const memberships = await Membership.find({ roomId })
    .populate('userId', 'publicId name username upiId contactNumber shareContactNumber isDeleted')
    .lean();

  const activeMembers = memberships
    .filter((m) => m.status === 'active' && m.userId)
    .map((m) => ({
      id: m.userId._id,
      publicId: m.userId.isDeleted ? '' : m.userId.publicId || '',
      name: m.userId.isDeleted ? 'Deleted user' : m.userId.name,
      username: m.userId.isDeleted ? 'deleted' : m.userId.username,
      upiId: m.userId.isDeleted ? '' : m.userId.upiId || '',
      contactNumber:
        !m.userId.isDeleted && m.userId.shareContactNumber ? m.userId.contactNumber || '' : '',
      role: m.role,
      leaveRequest: m.leaveRequest,
      friendship: { status: 'none', id: null, direction: null },
    }))
    .sort((a, b) => (a.role === b.role ? a.name.localeCompare(b.name) : a.role === 'admin' ? -1 : 1));

  // Attach friendship state relative to the current user (for Room Details friend buttons)
  const myIdStr = String(req.user._id);
  const myFriendships = await Friendship.find({
    $or: [{ requesterId: req.user._id }, { recipientId: req.user._id }],
  }).lean();
  const friendshipByOther = new Map();
  for (const f of myFriendships) {
    const isRequester = String(f.requesterId) === myIdStr;
    const otherId = String(isRequester ? f.recipientId : f.requesterId);
    friendshipByOther.set(otherId, {
      id: f._id,
      status: f.status,
      direction: isRequester ? 'outgoing' : 'incoming',
    });
  }
  for (const member of activeMembers) {
    const f = friendshipByOther.get(String(member.id));
    if (f) member.friendship = f;
  }

  const isAdmin = req.membership.role === 'admin';
  const pendingRequests = isAdmin
    ? memberships
        .filter((m) => m.status === 'pending' && m.userId)
        .map((m) => ({
          id: m.userId._id,
          name: m.userId.name,
          username: m.userId.username,
          requestedAt: m.createdAt,
        }))
    : [];

  const expenses = await Expense.find({ roomId, isDeleted: false }).lean();
  const payments = await Payment.find({ roomId }).lean();
  const balances = getUserRoomBalances(req.user._id, expenses, payments);

  const memberMap = new Map(activeMembers.map((m) => [String(m.id), m]));

  // Build per-person itemized breakdown (expenses + confirmed payments) for "To pay" / "To get"
  const buildBreakdown = (otherUserId) => {
    const me = String(req.user._id);
    const other = String(otherUserId);
    const items = [];

    for (const exp of expenses) {
      if (exp.isDeleted) continue;
      const payer = String(exp.paidBy);
      const mySplit = (exp.splits || []).find((s) => String(s.userId) === me)?.amountPaise || 0;
      const otherSplit = (exp.splits || []).find((s) => String(s.userId) === other)?.amountPaise || 0;

      if (payer === other && mySplit > 0) {
        items.push({
          id: `e-${exp._id}`,
          type: 'expense',
          label: exp.title?.trim() || 'Expense',
          date: exp.date || exp.createdAt,
          amountPaise: mySplit, // I owe them (+)
          sortAt: new Date(exp.date || exp.createdAt).getTime(),
        });
      } else if (payer === me && otherSplit > 0) {
        items.push({
          id: `e-${exp._id}`,
          type: 'expense',
          label: exp.title?.trim() || 'Expense',
          date: exp.date || exp.createdAt,
          amountPaise: -otherSplit, // They owe me (-)
          sortAt: new Date(exp.date || exp.createdAt).getTime(),
        });
      }
    }

    for (const pay of payments) {
      if (pay.status !== 'confirmed') continue;
      const from = String(pay.fromUserId);
      const to = String(pay.toUserId);
      if (from === me && to === other) {
        items.push({
          id: `p-${pay._id}`,
          type: 'payment',
          label: 'Confirmed payment',
          date: pay.respondedAt || pay.createdAt,
          amountPaise: -pay.amountPaise,
          sortAt: new Date(pay.respondedAt || pay.createdAt).getTime(),
        });
      } else if (from === other && to === me) {
        items.push({
          id: `p-${pay._id}`,
          type: 'payment',
          label: 'Confirmed payment',
          date: pay.respondedAt || pay.createdAt,
          amountPaise: pay.amountPaise,
          sortAt: new Date(pay.respondedAt || pay.createdAt).getTime(),
        });
      }
    }

    // Oldest at top, newest at bottom (chat style)
    return items.sort((a, b) => a.sortAt - b.sortAt);
  };

  const hydrate = (entry) => ({
    ...entry,
    name: memberMap.get(String(entry.userId))?.name || 'Former member',
    upiId: memberMap.get(String(entry.userId))?.upiId || '',
    items: buildBreakdown(entry.userId),
  });

  const awaitingConfirmation = payments
    .filter((p) => p.status === 'pending' && String(p.toUserId) === String(req.user._id))
    .map((p) => ({
      id: p._id,
      fromUserId: p.fromUserId,
      fromName: memberMap.get(String(p.fromUserId))?.name || 'Former member',
      amountPaise: p.amountPaise,
      method: p.method,
      note: p.note,
      createdAt: p.createdAt,
    }));

  return res.json({
    room: {
      id: room._id,
      name: room.name,
      type: room.type || 'group',
      createdAt: room.createdAt,
      ...(isAdmin ? { joinCode: room.joinCode } : {}),
      role: req.membership.role,
    },
    members: activeMembers,
    pendingRequests,
    balances: {
      totalRoomSpendPaise: balances.totalRoomSpendPaise,
      totalYouOwePaise: balances.totalYouOwePaise,
      totalOwedToYouPaise: balances.totalOwedToYouPaise,
      netPositionPaise: balances.netPositionPaise,
      youOwe: balances.youOwe.map(hydrate),
      owedToYou: balances.owedToYou.map(hydrate),
    },
    awaitingConfirmation,
    myLeaveRequest: req.membership.leaveRequest,
  });
}

export async function updateRoom(req, res) {
  const { roomId } = req.params;
  const room = await Room.findById(roomId);
  if (!room) return res.status(404).json({ error: 'Room not found' });

  const before = { name: room.name, joinCode: room.joinCode };
  if (req.body.joinCode && req.body.joinCode !== room.joinCode) {
    const taken = await Room.findOne({ joinCode: req.body.joinCode });
    if (taken) return res.status(409).json({ error: 'Join code is already in use' });
    room.joinCode = req.body.joinCode;
  }
  if (req.body.name) room.name = req.body.name;
  await room.save();

  await AuditLog.create({
    roomId: room._id,
    actorId: req.user._id,
    entityType: 'room',
    entityId: room._id,
    action: 'ROOM_UPDATED',
    before,
    after: { name: room.name, joinCode: room.joinCode },
  });

  return res.json({
    room: { id: room._id, name: room.name, joinCode: room.joinCode },
    message: 'Room settings updated.',
  });
}

export async function approveMember(req, res) {
  const { roomId, userId } = req.params;
  const membership = await Membership.findOne({ roomId, userId, status: 'pending' });
  if (!membership) return res.status(404).json({ error: 'Pending join request not found' });

  membership.status = 'active';
  membership.joinedAt = new Date();
  await membership.save();

  await Notification.create({
    userId,
    roomId,
    type: 'join_approved',
    message: 'Your request to join the room was approved.',
  });

  await AuditLog.create({
    roomId,
    actorId: req.user._id,
    entityType: 'membership',
    entityId: membership._id,
    action: 'MEMBER_APPROVED',
    after: { userId },
  });

  return res.json({ message: 'Member approved.' });
}

export async function rejectMember(req, res) {
  const { roomId, userId } = req.params;
  const membership = await Membership.findOne({ roomId, userId, status: 'pending' });
  if (!membership) return res.status(404).json({ error: 'Pending join request not found' });

  membership.status = 'rejected';
  await membership.save();

  return res.json({ message: 'Join request rejected.' });
}

export async function removeMember(req, res) {
  const { roomId, userId } = req.params;
  if (String(userId) === String(req.user._id)) {
    return res.status(400).json({ error: 'Admin cannot remove themselves. Transfer admin first.' });
  }
  const membership = await Membership.findOne({ roomId, userId, status: 'active' });
  if (!membership) return res.status(404).json({ error: 'Active member not found' });

  membership.status = 'removed';
  membership.leftAt = new Date();
  await membership.save();

  await AuditLog.create({
    roomId,
    actorId: req.user._id,
    entityType: 'membership',
    entityId: membership._id,
    action: 'MEMBER_REMOVED',
    after: { userId },
  });

  return res.json({ message: 'Member removed. Their history is preserved.' });
}

export async function transferAdmin(req, res) {
  const { roomId } = req.params;
  const { newAdminUserId } = req.body;
  if (String(newAdminUserId) === String(req.user._id)) {
    return res.status(400).json({ error: 'You are already the admin' });
  }

  const target = await Membership.findOne({ roomId, userId: newAdminUserId, status: 'active' });
  if (!target) return res.status(404).json({ error: 'Target member is not active in this room' });

  req.membership.role = 'member';
  target.role = 'admin';
  await req.membership.save();
  await target.save();

  await AuditLog.create({
    roomId,
    actorId: req.user._id,
    entityType: 'membership',
    entityId: target._id,
    action: 'ROLE_TRANSFERRED',
    before: { adminUserId: req.user._id },
    after: { adminUserId: newAdminUserId },
  });

  return res.json({ message: 'Admin role transferred successfully.' });
}

export async function leaveRoom(req, res) {
  const { roomId } = req.params;
  if (req.membership.role === 'admin') {
    const otherActive = await Membership.countDocuments({
      roomId,
      userId: { $ne: req.user._id },
      status: 'active',
    });
    if (otherActive > 0) {
      return res.status(400).json({
        error: 'Transfer the admin role to another member before leaving this room.',
      });
    }
  }

  const expenses = await Expense.find({ roomId, isDeleted: false }).lean();
  const payments = await Payment.find({ roomId }).lean();
  const balances = getUserRoomBalances(req.user._id, expenses, payments);

  if (balances.youOwe.length === 0) {
    req.membership.status = 'left';
    req.membership.leftAt = new Date();
    req.membership.leaveRequest = { status: 'none', requestedAt: null, requiredApprovals: [] };
    await req.membership.save();

    await AuditLog.create({
      roomId,
      actorId: req.user._id,
      entityType: 'membership',
      entityId: req.membership._id,
      action: 'MEMBER_LEFT',
    });

    const othersLeft = await Membership.find({
      roomId,
      userId: { $ne: req.user._id },
      status: 'active',
    })
      .select('userId')
      .lean();
    if (othersLeft.length > 0) {
      await Notification.insertMany(
        othersLeft.map((m) => ({
          userId: m.userId,
          roomId,
          type: 'member_left',
          message: `${req.user.name} left the room.`,
        }))
      );
    }

    return res.json({ left: true, message: 'You have left the room. History is preserved.' });
  }

  // Member still owes money -> initiate approval request to each creditor
  const requiredApprovals = balances.youOwe.map((item) => ({
    creditorId: item.userId,
    approved: false,
    approvedAt: null,
  }));

  req.membership.leaveRequest = {
    status: 'pending',
    requestedAt: new Date(),
    requiredApprovals,
  };
  await req.membership.save();

  await Notification.insertMany(
    balances.youOwe.map((item) => ({
      userId: item.userId,
      roomId,
      type: 'leave_approval_needed',
      message: `${req.user.name} wants to leave with unpaid dues and needs your approval.`,
      meta: { leavingUserId: req.user._id, amountPaise: item.amountPaise },
    }))
  );

  return res.json({
    left: false,
    leaveRequest: req.membership.leaveRequest,
    message: 'Leave approval request sent to the member(s) you owe.',
  });
}

export async function approveLeaveRequest(req, res) {
  const { roomId, leavingUserId } = req.params;
  const target = await Membership.findOne({ roomId, userId: leavingUserId, status: 'active' });
  if (!target || target.leaveRequest?.status !== 'pending') {
    return res.status(404).json({ error: 'Pending leave request not found' });
  }

  const entry = target.leaveRequest.requiredApprovals.find(
    (a) => String(a.creditorId) === String(req.user._id)
  );
  if (!entry) {
    return res.status(403).json({ error: 'Your approval is not required for this request' });
  }

  entry.approved = true;
  entry.approvedAt = new Date();

  const allApproved = target.leaveRequest.requiredApprovals.every((a) => a.approved);
  if (allApproved) {
    target.status = 'left';
    target.leftAt = new Date();
    target.leaveRequest.status = 'none';
  }
  await target.save();

  await Notification.create({
    userId: leavingUserId,
    roomId,
    type: 'leave_approved',
    message: allApproved
      ? 'Your leave request was fully approved. You have left the room.'
      : `${req.user.name} approved your leave request.`,
  });

  return res.json({
    completed: allApproved,
    message: allApproved
      ? 'Leave request fully approved. Member has left the room.'
      : 'Approval recorded. Waiting for remaining creditors.',
  });
}

export async function rejoinRoom(req, res) {
  const { roomId } = req.params;
  const membership = await Membership.findOne({
    roomId,
    userId: req.user._id,
  });

  if (!membership || membership.status !== 'left') {
    return res.status(403).json({
      error: 'Only members who left voluntarily can rejoin without admin approval.',
    });
  }

  membership.status = 'active';
  membership.leftAt = null;
  membership.leaveRequest = { status: 'none', requestedAt: null, requiredApprovals: [] };
  await membership.save();

  const others = await Membership.find({
    roomId,
    userId: { $ne: req.user._id },
    status: 'active',
  })
    .select('userId')
    .lean();

  if (others.length > 0) {
    await Notification.insertMany(
      others.map((m) => ({
        userId: m.userId,
        roomId,
        type: 'member_rejoined',
        message: `${req.user.name} rejoined the room.`,
      }))
    );
  }

  await AuditLog.create({
    roomId,
    actorId: req.user._id,
    entityType: 'membership',
    entityId: membership._id,
    action: 'MEMBER_REJOINED',
  });

  return res.json({ message: 'Rejoined room successfully!' });
}
