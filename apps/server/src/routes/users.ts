import { Router } from 'express';
import { validate } from '../middleware/validate.js';
import { authenticate, requireAuth } from '../middleware/authenticate.js';
import {
  changePasswordSchema,
  searchQuerySchema,
  updateMeSchema,
  updateSettingsSchema,
} from '../validators/users.js';
import * as userController from '../controllers/userController.js';

const router = Router();

router.get('/search', authenticate as never, requireAuth as never, validate(searchQuerySchema, 'query'), userController.search);
router.patch('/me', authenticate as never, requireAuth as never, validate(updateMeSchema), userController.updateMe);
router.delete('/me', authenticate as never, requireAuth as never, userController.deleteMe);
router.get(
  '/me/settings',
  authenticate as never,
  requireAuth as never,
  userController.getMySettings,
);
router.patch(
  '/me/settings',
  authenticate as never,
  requireAuth as never,
  validate(updateSettingsSchema),
  userController.updateMySettings,
);
router.get(
  '/me/profile',
  authenticate as never,
  requireAuth as never,
  userController.getMeFull,
);
router.get('/me/rooms', authenticate as never, requireAuth as never, userController.getMyRooms);
router.get('/:username', userController.getProfile);

export default router;
