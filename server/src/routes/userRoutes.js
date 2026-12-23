import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { updateUpiSchema } from '../validators/authValidators.js';
import { updateProfileSchema } from '../validators/friendValidators.js';
import {
  updateUpi,
  updateProfile,
  deleteAccount,
  listNotifications,
  markNotificationRead,
  markAllNotificationsRead,
} from '../controllers/userController.js';

const router = Router();

router.use(requireAuth);
router.patch('/upi', validate(updateUpiSchema), updateUpi);
router.patch('/profile', validate(updateProfileSchema), updateProfile);
router.delete('/account', deleteAccount);
router.get('/notifications', listNotifications);
router.patch('/notifications/read-all', markAllNotificationsRead);
router.patch('/notifications/:id/read', markNotificationRead);

export default router;
