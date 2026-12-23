import mongoose from 'mongoose';

const notificationSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    roomId: { type: mongoose.Schema.Types.ObjectId, ref: 'Room', default: null },
    type: {
      type: String,
      enum: [
        'upi_changed',
        'payment_pending',
        'payment_confirmed',
        'payment_disputed',
        'payment_reminder',
        'join_request',
        'join_approved',
        'leave_approval_needed',
        'leave_approved',
        'member_left',
        'member_rejoined',
        'friend_request',
        'friend_accepted',
        'expense_share',
      ],
      required: true,
    },
    message: { type: String, required: true },
    isRead: { type: Boolean, default: false },
    meta: { type: mongoose.Schema.Types.Mixed, default: {} },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

export const Notification = mongoose.model('Notification', notificationSchema);
