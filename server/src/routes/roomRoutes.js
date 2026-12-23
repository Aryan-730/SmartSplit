import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { requireRoomMember, requireRoomAdmin } from '../middleware/roomAccess.js';
import { joinCodeLimiter } from '../middleware/rateLimiter.js';
import { validate } from '../middleware/validate.js';
import {
  createRoomSchema,
  joinRoomSchema,
  updateRoomSchema,
  transferAdminSchema,
} from '../validators/roomValidators.js';
import {
  listMyRooms,
  createRoom,
  requestJoinRoom,
  getRoomDetails,
  updateRoom,
  approveMember,
  rejectMember,
  removeMember,
  transferAdmin,
  leaveRoom,
  approveLeaveRequest,
  rejoinRoom,
} from '../controllers/roomController.js';

const router = Router();
router.use(requireAuth);

router.get('/', listMyRooms);
router.post('/', validate(createRoomSchema), createRoom);
router.post('/join', joinCodeLimiter, validate(joinRoomSchema), requestJoinRoom);
router.post('/:roomId/rejoin', rejoinRoom);

router.get('/:roomId', requireRoomMember, getRoomDetails);
router.patch('/:roomId', requireRoomMember, requireRoomAdmin, validate(updateRoomSchema), updateRoom);
router.post('/:roomId/members/:userId/approve', requireRoomMember, requireRoomAdmin, approveMember);
router.post('/:roomId/members/:userId/reject', requireRoomMember, requireRoomAdmin, rejectMember);
router.delete('/:roomId/members/:userId', requireRoomMember, requireRoomAdmin, removeMember);
router.post(
  '/:roomId/transfer-admin',
  requireRoomMember,
  requireRoomAdmin,
  validate(transferAdminSchema),
  transferAdmin
);
router.post('/:roomId/leave', requireRoomMember, leaveRoom);
router.post('/:roomId/leave-approvals/:leavingUserId', requireRoomMember, approveLeaveRequest);

export default router;
