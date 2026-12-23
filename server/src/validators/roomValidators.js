import { z } from 'zod';

const joinCodeField = z
  .string()
  .trim()
  .toUpperCase()
  .min(4, 'Join code must be at least 4 characters')
  .max(20, 'Join code must be at most 20 characters')
  .regex(/^[A-Z0-9-]+$/, 'Join code can only contain letters, numbers, and hyphens');

export const createRoomSchema = z.object({
  name: z.string().trim().min(2, 'Room name must be at least 2 characters').max(80),
  joinCode: joinCodeField.optional(),
});

export const joinRoomSchema = z.object({
  joinCode: joinCodeField,
});

export const updateRoomSchema = z
  .object({
    name: z.string().trim().min(2).max(80).optional(),
    joinCode: joinCodeField.optional(),
  })
  .refine((d) => d.name !== undefined || d.joinCode !== undefined, {
    message: 'Provide a room name or join code to update',
  });

export const transferAdminSchema = z.object({
  newAdminUserId: z.string().min(1, 'Select a member to transfer admin role to'),
});
