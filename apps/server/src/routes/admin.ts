import { Router } from 'express';
import { authenticate } from '../middleware/authenticate.js';
import * as ac from '../controllers/adminController.js';

const router = Router();
router.use(authenticate);

router.get('/stats', ac.getStats);
router.get('/users', ac.listUsers);
router.patch('/users/:userId/status', ac.updateUserStatus);
router.get('/rooms', ac.listRooms);
router.patch('/rooms/:roomId/close', ac.closeRoom);
router.get('/reports', ac.listReports);
router.patch('/reports/:reportId', ac.updateReport);
router.get('/audit-logs', ac.getAuditLogs);

export default router;
