import mongoose from 'mongoose';
import { generatePublicId } from '../utils/friendCode.js';

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    username: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      minlength: 3,
      maxlength: 30,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    publicId: {
      type: String,
      unique: true,
      sparse: true,
      uppercase: true,
      trim: true,
    },
    passwordHash: { type: String, required: true },
    avatar: { type: String, default: '', trim: true, maxlength: 300 },
    upiId: { type: String, default: '', trim: true, maxlength: 100 },
    contactNumber: { type: String, default: '', trim: true, maxlength: 20 },
    shareContactNumber: { type: Boolean, default: false },
    isEmailVerified: { type: Boolean, default: false },
    emailVerifyTokenHash: { type: String, default: null },
    emailVerifyExpires: { type: Date, default: null },
    resetPasswordTokenHash: { type: String, default: null },
    resetPasswordExpires: { type: Date, default: null },
    isDeleted: { type: Boolean, default: false },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

userSchema.pre('save', async function (next) {
  if (!this.publicId && !this.isDeleted) {
    this.publicId = generatePublicId();
  }
  next();
});

userSchema.methods.toSafeJSON = function () {
  return {
    id: this._id,
    publicId: this.publicId,
    name: this.isDeleted ? 'Deleted user' : this.name,
    username: this.username,
    email: this.email,
    avatar: this.avatar || '',
    upiId: this.upiId || '',
    contactNumber: this.contactNumber || '',
    shareContactNumber: Boolean(this.shareContactNumber),
    isEmailVerified: this.isEmailVerified,
    createdAt: this.createdAt,
  };
};

export const User = mongoose.model('User', userSchema);
