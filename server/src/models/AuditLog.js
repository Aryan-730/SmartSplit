import mongoose from 'mongoose';

const auditLogSchema = new mongoose.Schema(
  {
    roomId: { type: mongoose.Schema.Types.ObjectId, ref: 'Room', index: true },
    actorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    entityType: {
      type: String,
      enum: ['expense', 'payment', 'membership', 'room', 'user'],
      required: true,
    },
    entityId: { type: mongoose.Schema.Types.ObjectId, required: true },
    action: { type: String, required: true },
    before: { type: mongoose.Schema.Types.Mixed, default: null },
    after: { type: mongoose.Schema.Types.Mixed, default: null },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

export const AuditLog = mongoose.model('AuditLog', auditLogSchema);
