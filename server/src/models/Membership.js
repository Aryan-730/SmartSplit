import mongoose from 'mongoose';

const leaveApprovalSchema = new mongoose.Schema(
  {
    creditorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    approved: { type: Boolean, default: false },
    approvedAt: { type: Date, default: null },
  },
  { _id: false }
);

const membershipSchema = new mongoose.Schema(
  {
    roomId: { type: mongoose.Schema.Types.ObjectId, ref: 'Room', required: true, index: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    role: { type: String, enum: ['admin', 'member'], default: 'member' },
    status: {
      type: String,
      enum: ['pending', 'active', 'left', 'removed', 'rejected'],
      default: 'pending',
    },
    leaveRequest: {
      status: { type: String, enum: ['none', 'pending'], default: 'none' },
      requestedAt: { type: Date, default: null },
      requiredApprovals: { type: [leaveApprovalSchema], default: [] },
    },
    joinedAt: { type: Date, default: null },
    leftAt: { type: Date, default: null },
  },
  { timestamps: true }
);

membershipSchema.index({ roomId: 1, userId: 1 }, { unique: true });

export const Membership = mongoose.model('Membership', membershipSchema);
