import { Router } from 'express';
import { createAttendance, exportAttendance, listAttendance } from '../controllers/attendance.controller.js';
import { authenticate } from '../middlewares/auth.middleware.js';
import { allowRoles } from '../middlewares/role.middleware.js';
import uploader from '../middlewares/upload.middleware.js';
import { asyncHandler } from '../utils/async-handler.js';

const router = Router();
router.use(authenticate);
router.get('/', asyncHandler(listAttendance));
router.get('/export', allowRoles('admin'), asyncHandler(exportAttendance));
router.post('/', allowRoles('user'), uploader.single('image'), asyncHandler(createAttendance));

export default router;