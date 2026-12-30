import mongoose from 'mongoose';
import { User } from '../models/User.js';
import { Room } from '../models/Room.js';
import { Membership } from '../models/Membership.js';
import { Friendship, makePairKey } from '../models/Friendship.js';
import { Expense } from '../models/Expense.js';
import { Payment } from '../models/Payment.js';
import { Notification } from '../models/Notification.js';
import { isValidPublicId } from '../utils/friendCode.js';
import { serializeSearchUser, serializeConnectedUser } from '../utils/privacy.js';
import { getUserRoomBalances } from '../utils/balances.js';

export async function searchByExactId(req, res) {
  const raw = String(req.query.code || '').trim();
  if (!raw) {
    return res.status(400).json({ error: 'Enter an exact username or ID like SS-7K4P9Q' });
  }

  let found = null;
  if (isValidPublicId(raw)) {
    found = await User.findOne({ publicId: raw.toUpperCase(), isDeleted: false }).lean();
  } else {
    const uname = raw.toLowerCase();
    if (!/^[a-z0-9._-]{3,30}$/.test(uname)) {
      return res.status(400).json({ error: 'Enter an exact username or ID like SS-7K4P9Q' });
    }
    found = await User.findOne({ username: uname, isDeleted: false }).lean();
  }

  if (!found || String(found._id) === String(req.user._id)) {
    return res.json({ user: null });
  }

  const pairKey = makePairKey(req.user._id, found._id);
  const existing = await Friendship.findOne({ pairKey }).lean();
  if (existing?.status === 'blocked') {
    return res.json({ user: null });
  }

  return res.json({
    user: serializeSearchUser(found),
    relationship: existing?.status || 'none',
  });
}

export async function listFriends(req, res) {
  const uid = String(req.user._id);
  const rows = await Friendship.find({
    $or: [{ requesterId: req.user._id }, { recipientId: req.user._id }],
    status: { $in: ['accepted', 'pending'] },
  })
    .populate('requesterId', 'publicId name username avatar upiId contactNumber shareContactNumber isDeleted')
    .populate('recipientId', 'publicId name username avatar upiId contactNumber shareContactNumber isDeleted')
    .sort({ updatedAt: -1 })
    .lean();

  const directRoomIds = rows
    .filter((r) => r.status === 'accepted' && r.directRoomId)
    .map((r) => r.directRoomId);

  const [allExpenses, allPayments] =
    directRoomIds.length > 0
      ? await Promise.all([
          Expense.find({ roomId: { $in: directRoomIds }, isDeleted: false }).lean(),
          Payment.find({ roomId: { $in: directRoomIds } }).lean(),
        ])
      : [[], []];

  const expensesByRoom = new Map();
  for (const exp of allExpenses) {
    const key = String(exp.roomId);
    if (!expensesByRoom.has(key)) expensesByRoom.set(key, []);
    expensesByRoom.get(key).push(exp);
  }
  const paymentsByRoom = new Map();
  for (const pay of allPayments) {
    const key = String(pay.roomId);
    if (!paymentsByRoom.has(key)) paymentsByRoom.set(key, []);
    paymentsByRoom.get(key).push(pay);
  }

  const friends = [];
  const incomingRequests = [];
  const outgoingRequests = [];

  for (const row of rows) {
    const isRequester = String(row.requesterId?._id) === uid;
    const other = isRequester ? row.recipientId : row.requesterId;
    if (!other) continue;

    if (row.status === 'pending') {
      const item = {
        friendshipId: row._id,
        user: serializeSearchUser(other) || {
          id: other._id,
          name: 'Deleted user',
          username: 'deleted',
          avatar: '',
        },
        createdAt: row.createdAt,
      };
      if (isRequester) outgoingRequests.push(item);
      else incomingRequests.push(item);
    } else if (row.status === 'accepted') {
      let balance = {
        totalYouOwePaise: 0,
        totalOwedToYouPaise: 0,
        netPositionPaise: 0,
      };
      if (row.directRoomId) {
        const key = String(row.directRoomId);
        const b = getUserRoomBalances(
          req.user._id,
          expensesByRoom.get(key) || [],
          paymentsByRoom.get(key) || []
        );
        balance = {
          totalYouOwePaise: b.totalYouOwePaise,
          totalOwedToYouPaise: b.totalOwedToYouPaise,
          netPositionPaise: b.netPositionPaise,
        };
      }
      friends.push({
        friendshipId: row._id,
        directRoomId: row.directRoomId,
        user: serializeConnectedUser(other),
        balance,
      });
    }
  }

  const notifications = await Notification.find({
    userId: req.user._id,
    type: { $in: ['friend_request', 'friend_accepted'] },
  })
    .sort({ createdAt: -1 })
    .limit(20)
    .lean();

  return res.json({ friends, incomingRequests, outgoingRequests, notifications });
}

export async function sendFriendRequest(req, res) {
  const code = req.body.publicId;
  const target = await User.findOne({ publicId: code, isDeleted: false });
  if (!target) {
    return res.status(404).json({ error: 'No user found with that ID' });
  }
  if (String(target._id) === String(req.user._id)) {
    return res.status(400).json({ error: 'You cannot add yourself as a friend' });
  }

  const pairKey = makePairKey(req.user._id, target._id);
  let friendship = await Friendship.findOne({ pairKey });

  if (friendship) {
    if (friendship.status === 'accepted') {
      return res.status(409).json({ error: 'You are already friends' });
    }
    if (friendship.status === 'pending') {
      return res.status(409).json({ error: 'A friend request already exists between you' });
    }
    if (friendship.status === 'blocked') {
      return res.status(403).json({ error: 'Unable to send a friend request to this user' });
    }
    friendship.requesterId = req.user._id;
    friendship.recipientId = target._id;
    friendship.status = 'pending';
    await friendship.save();
  } else {
    friendship = await Friendship.create({
      requesterId: req.user._id,
      recipientId: target._id,
      pairKey,
      status: 'pending',
    });
  }

  await Notification.create({
    userId: target._id,
    type: 'friend_request',
    message: `${req.user.name} sent you a friend request.`,
    meta: { friendshipId: friendship._id },
  });

  return res.status(201).json({ message: 'Friend request sent.' });
}

export async function acceptFriendRequest(req, res) {
  const session = await mongoose.startSession();
  try {
    let result = null;

    const runAccept = async (activeSession) => {
      const opts = activeSession ? { session: activeSession } : {};
      const friendship = await Friendship.findById(req.params.friendshipId, null, opts);
      if (!friendship) {
        return { status: 404, body: { error: 'Pending friend request not found' } };
      }
      if (String(friendship.recipientId) !== String(req.user._id)) {
        return { status: 403, body: { error: 'Only the recipient can accept this request' } };
      }
      // Idempotent: clicking Accept twice returns the existing friendship without duplicates
      if (friendship.status === 'accepted') {
        return {
          status: 200,
          body: { message: 'Friend request already accepted!', directRoomId: friendship.directRoomId },
        };
      }
      if (friendship.status !== 'pending') {
        return { status: 404, body: { error: 'Pending friend request not found' } };
      }

      // Create or reuse private 2-member direct room (intentional: powers 1-on-1 splits/payments)
      let directRoomId = friendship.directRoomId;
      if (!directRoomId) {
        const [room] = await Room.create(
          [{ name: 'Direct', type: 'direct', createdBy: req.user._id }],
          opts
        );
        directRoomId = room._id;

        await Membership.insertMany(
          [
            {
              roomId: room._id,
              userId: friendship.requesterId,
              role: 'member',
              status: 'active',
              joinedAt: new Date(),
            },
            {
              roomId: room._id,
              userId: friendship.recipientId,
              role: 'member',
              status: 'active',
              joinedAt: new Date(),
            },
          ],
          opts
        );
      }

      friendship.status = 'accepted';
      friendship.directRoomId = directRoomId;
      await friendship.save(opts);

      await Notification.create(
        [
          {
            userId: friendship.requesterId,
            roomId: directRoomId,
            type: 'friend_accepted',
            message: `${req.user.name} accepted your friend request.`,
            meta: { friendshipId: friendship._id },
          },
        ],
        opts
      );

      return {
        status: 200,
        body: { message: 'Friend request accepted!', directRoomId },
      };
    };

    try {
      await session.withTransaction(async () => {
        result = await runAccept(session);
      });
    } catch (txErr) {
      // Standalone MongoDB (dev) does not support transactions; fall back without session
      if (txErr?.code === 20 || /Transaction numbers are only allowed/.test(txErr?.message || '')) {
        result = await runAccept(null);
      } else {
        throw txErr;
      }
    }

    return res.status(result.status).json(result.body);
  } catch (err) {
    console.error('[acceptFriendRequest]', err?.code, err?.message);
    return res.status(500).json({
      error: 'Could not accept friend request right now. Please try again.',
    });
  } finally {
    await session.endSession();
  }
}

export async function rejectFriendRequest(req, res) {
  try {
    const friendship = await Friendship.findById(req.params.friendshipId);
    if (!friendship || friendship.status !== 'pending') {
      return res.status(404).json({ error: 'Pending friend request not found' });
    }
    if (String(friendship.recipientId) !== String(req.user._id)) {
      return res.status(403).json({ error: 'Only the recipient can reject this request' });
    }
    friendship.status = 'rejected';
    await friendship.save();
    return res.json({ message: 'Friend request rejected.' });
  } catch (err) {
    console.error('[rejectFriendRequest]', err);
    return res.status(500).json({ error: err?.message || 'Could not decline friend request.' });
  }
}

export async function cancelFriendRequest(req, res) {
  const friendship = await Friendship.findById(req.params.friendshipId);
  if (!friendship || friendship.status !== 'pending') {
    return res.status(404).json({ error: 'Pending friend request not found' });
  }
  if (String(friendship.requesterId) !== String(req.user._id)) {
    return res.status(403).json({ error: 'Only the sender can cancel this request' });
  }
  friendship.status = 'cancelled';
  await friendship.save();
  return res.json({ message: 'Friend request cancelled.' });
}

export async function removeFriend(req, res) {
  const friendship = await Friendship.findById(req.params.friendshipId);
  if (!friendship) return res.status(404).json({ error: 'Friendship not found' });
  const uid = String(req.user._id);
  if (String(friendship.requesterId) !== uid && String(friendship.recipientId) !== uid) {
    return res.status(403).json({ error: 'Not authorized' });
  }
  // Never erase direct room, expenses, payments, or unpaid dues
  friendship.status = 'removed';
  await friendship.save();
  return res.json({ message: 'Friend removed. Shared history and balances are preserved.' });
}

export async function blockFriend(req, res) {
  const friendship = await Friendship.findById(req.params.friendshipId);
  if (!friendship) return res.status(404).json({ error: 'Relationship not found' });
  const uid = String(req.user._id);
  if (String(friendship.requesterId) !== uid && String(friendship.recipientId) !== uid) {
    return res.status(403).json({ error: 'Not authorized' });
  }
  // Never erase direct room, expenses, payments, or unpaid dues
  friendship.status = 'blocked';
  friendship.blockedBy = req.user._id;
  await friendship.save();
  return res.json({ message: 'User blocked. Shared history and balances are preserved.' });
}
