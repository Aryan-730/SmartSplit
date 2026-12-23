import mongoose from 'mongoose';

const paymentSchema = new mongoose.Schema(
  {
    roomId: { type: mongoose.Schema.Types.ObjectId, ref: 'Room', required: true, index: true },
    fromUserId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    toUserId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    amountPaise: { type: Number, required: true, min: 1 },
    method: { type: String, enum: ['upi', 'cash', 'other'], default: 'upi' },
    note: { type: String, trim: true, maxlength: 200, default: '' },
    status: {
      type: String,
      enum: ['pending', 'confirmed', 'disputed', 'cancelled'],
      default: 'pending',
    },
    respondedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

export const Payment = mongoose.model('Payment', paymentSchema);
