import { z } from 'zod';

const customEntrySchema = z.object({
  userId: z.string().min(1),
  amountPaise: z.number().int().min(0).optional().nullable(),
});

export const createExpenseSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(120),
  amountPaise: z.number().int().positive('Amount must be greater than 0'),
  paidBy: z.string().min(1, 'Select who paid'),
  date: z.string().optional(),
  category: z.string().trim().min(1).max(40).default('General'),
  splitType: z.enum(['equal', 'custom']),
  customSplits: z.array(customEntrySchema).optional(),
});

export const updateExpenseSchema = createExpenseSchema.partial().refine(
  (d) => Object.keys(d).length > 0,
  { message: 'Provide at least one field to update' }
);
