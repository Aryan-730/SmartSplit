import crypto from 'crypto';

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // excludes confusing 0/O/1/I

export function generatePublicId() {
  const bytes = crypto.randomBytes(6);
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += ALPHABET[bytes[i] % ALPHABET.length];
  }
  return `SS-${code}`;
}

export async function generateUniquePublicId(UserModel) {
  for (let attempt = 0; attempt < 10; attempt++) {
    const candidate = generatePublicId();
    const exists = await UserModel.exists({ publicId: candidate });
    if (!exists) return candidate;
  }
  throw new Error('Could not generate a unique user ID. Please try again.');
}

export function isValidPublicId(value) {
  return typeof value === 'string' && /^SS-[A-Z0-9]{6}$/.test(value.trim().toUpperCase());
}
