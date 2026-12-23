import { z } from 'zod';

export const createPaymentSchema = z.object({
  toUserId: z.string().min(1, 'Select who you paid'),
  amountPaise: z.number().int().positive('Amount must be greater than 0'),
  method: z.enum(['upi', 'cash', 'other']).default('upi'),
  note: z.string().trim().max(200).optional(),
});

export const remindSchema = z.object({
  toUserId: z.string().min(1),
  message: z.string().trim().max(200).optional(),
});
