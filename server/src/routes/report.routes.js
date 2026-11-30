import { Router } from 'express';
import { reviewReport } from '../controllers/report.controller.js';
import { authenticate } from '../middlewares/auth.middleware.js';
import { allowRoles } from '../middlewares/role.middleware.js';
import { asyncHandler } from '../utils/async-handler.js';
const router = Router();
router.use(authenticate, allowRoles('admin'));
router.patch('/:reportId/review', asyncHandler(reviewReport));
export default router;
