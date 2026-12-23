import { Membership } from '../models/Membership.js';

export async function requireRoomMember(req, res, next) {
  try {
    const { roomId } = req.params;
    const membership = await Membership.findOne({
      roomId,
      userId: req.user._id,
      status: 'active',
    });
    if (!membership) {
      return res.status(403).json({ error: 'You are not an active member of this room' });
    }
    req.membership = membership;
    next();
  } catch {
    return res.status(400).json({ error: 'Invalid room ID' });
  }
}

export function requireRoomAdmin(req, res, next) {
  if (!req.membership || req.membership.role !== 'admin') {
    return res.status(403).json({ error: 'Admin access required for this action' });
  }
  next();
}
