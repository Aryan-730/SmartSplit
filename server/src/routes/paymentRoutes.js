import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { requireRoomMember } from '../middleware/roomAccess.js';
import { validate } from '../middleware/validate.js';
import { createPaymentSchema, remindSchema } from '../validators/paymentValidators.js';
import {
  createPayment,
  confirmPayment,
  disputePayment,
  cancelPayment,
  sendReminder,
  getRoomHistory,
} from '../controllers/paymentController.js';

const router = Router({ mergeParams: true });
router.use(requireAuth, requireRoomMember);

router.post('/payments', validate(createPaymentSchema), createPayment);
router.post('/payments/:paymentId/confirm', confirmPayment);
router.post('/payments/:paymentId/dispute', disputePayment);
router.post('/payments/:paymentId/cancel', cancelPayment);
router.post('/payments/remind', validate(remindSchema), sendReminder);
router.get('/history', getRoomHistory);

export default router;
