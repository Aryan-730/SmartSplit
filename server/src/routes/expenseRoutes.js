import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { requireRoomMember } from '../middleware/roomAccess.js';
import { validate } from '../middleware/validate.js';
import {
  createExpenseSchema,
  updateExpenseSchema,
} from '../validators/expenseValidators.js';
import {
  listExpenses,
  createExpense,
  updateExpense,
  deleteExpense,
} from '../controllers/expenseController.js';

const router = Router({ mergeParams: true });
router.use(requireAuth, requireRoomMember);

router.get('/', listExpenses);
router.post('/', validate(createExpenseSchema), createExpense);
router.patch('/:expenseId', validate(updateExpenseSchema), updateExpense);
router.delete('/:expenseId', deleteExpense);

export default router;
