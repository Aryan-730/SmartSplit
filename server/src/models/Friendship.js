import mongoose from 'mongoose';

const friendshipSchema = new mongoose.Schema(
  {
    requesterId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    recipientId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    // Normalized pair key `${minId}|${maxId}` prevents duplicate requests in either direction
    pairKey: { type: String, required: true, unique: true },
    status: {
      type: String,
      enum: ['pending', 'accepted', 'rejected', 'cancelled', 'removed', 'blocked'],
      default: 'pending',
    },
    blockedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    directRoomId: { type: mongoose.Schema.Types.ObjectId, ref: 'Room', default: null },
  },
  { timestamps: true }
);

export function makePairKey(idA, idB) {
  const a = String(idA);
  const b = String(idB);
  return a < b ? `${a}|${b}` : `${b}|${a}`;
}

export const Friendship = mongoose.model('Friendship', friendshipSchema);
