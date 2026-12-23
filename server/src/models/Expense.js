import mongoose from 'mongoose';

const splitSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    amountPaise: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const expenseSchema = new mongoose.Schema(
  {
    roomId: { type: mongoose.Schema.Types.ObjectId, ref: 'Room', required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    amountPaise: { type: Number, required: true, min: 1 },
    paidBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    date: { type: Date, required: true, default: Date.now },
    category: { type: String, trim: true, default: 'General', maxlength: 40 },
    splitType: { type: String, enum: ['equal', 'custom'], required: true },
    splits: { type: [splitSchema], required: true },
    isDeleted: { type: Boolean, default: false },
  },
  { timestamps: true }
);

export const Expense = mongoose.model('Expense', expenseSchema);
