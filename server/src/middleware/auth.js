import { User } from '../models/User.js';
import { AUTH_COOKIE_NAME, verifyAuthToken } from '../utils/tokens.js';
import { generateUniquePublicId } from '../utils/friendCode.js';

export async function requireAuth(req, res, next) {
  try {
    const token = req.cookies?.[AUTH_COOKIE_NAME];
    if (!token) {
      return res.status(401).json({ error: 'Authentication required' });
    }
    const payload = verifyAuthToken(token);
    const user = await User.findById(payload.sub);
    if (!user || user.isDeleted) {
      return res.status(401).json({ error: 'Invalid session' });
    }
    // Automatically backfill unique non-editable ID for existing users
    if (!user.publicId) {
      user.publicId = await generateUniquePublicId(User);
      await user.save();
    }
    req.user = user;
    next();
  } catch {
    return res.status(401).json({ error: 'Invalid or expired session' });
  }
}
