import mongoose from 'mongoose';

const roomSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    type: { type: String, enum: ['group', 'direct'], default: 'group' },
    joinCode: {
      type: String,
      uppercase: true,
      trim: true,
      minlength: 4,
      maxlength: 20,
    },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

// Partial unique index: enforces uniqueness only when joinCode is a string.
// Direct rooms omit joinCode so multiple direct rooms never collide on null.
roomSchema.index(
  { joinCode: 1 },
  { unique: true, partialFilterExpression: { joinCode: { $type: 'string' } } }
);

export const Room = mongoose.model('Room', roomSchema);
