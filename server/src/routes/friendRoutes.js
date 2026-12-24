import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { friendSearchLimiter, friendRequestLimiter } from '../middleware/rateLimiter.js';
import { validate } from '../middleware/validate.js';
import { friendCodeSchema } from '../validators/friendValidators.js';
import {
  searchByExactId,
  listFriends,
  sendFriendRequest,
  acceptFriendRequest,
  rejectFriendRequest,
  cancelFriendRequest,
  removeFriend,
  blockFriend,
} from '../controllers/friendController.js';

const router = Router();
router.use(requireAuth);

router.get('/', listFriends);
router.get('/search', friendSearchLimiter, searchByExactId);
router.post('/request', friendRequestLimiter, validate(friendCodeSchema), sendFriendRequest);
router.post('/:friendshipId/accept', acceptFriendRequest);
router.post('/:friendshipId/reject', rejectFriendRequest);
router.post('/:friendshipId/cancel', cancelFriendRequest);
router.delete('/:friendshipId', removeFriend);
router.post('/:friendshipId/block', blockFriend);

export default router;
