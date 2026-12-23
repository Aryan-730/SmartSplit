import { z } from 'zod';

export const friendCodeSchema = z.object({
  publicId: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^SS-[A-Z0-9]{6}$/, 'Enter a valid ID like SS-7K4P9Q'),
});

export const updateProfileSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80).optional(),
  username: z
    .string()
    .trim()
    .toLowerCase()
    .min(3, 'Username must be at least 3 characters')
    .max(30)
    .regex(/^[a-z0-9._-]+$/, 'Username can only contain letters, numbers, dots, underscores, and hyphens')
    .optional(),
  email: z.string().trim().toLowerCase().email('Enter a valid email address').optional(),
  currentPassword: z.string().optional(),
  avatar: z.string().trim().max(300).optional(),
  upiId: z
    .string()
    .trim()
    .max(100)
    .refine(
      (val) => val === '' || /^[a-zA-Z0-9.\-_]{2,256}@[a-zA-Z]{2,64}$/.test(val),
      'Enter a valid UPI ID (e.g. name@okicici) or leave blank to clear'
    )
    .optional(),
  contactNumber: z
    .string()
    .trim()
    .max(20)
    .refine(
      (val) => val === '' || /^[+\d\s\-()]{7,20}$/.test(val),
      'Enter a valid contact number or leave blank to clear'
    )
    .optional(),
  shareContactNumber: z.boolean().optional(),
});
