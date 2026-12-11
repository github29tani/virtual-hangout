import { Router } from 'express';
import { validate } from '../middleware/validate.js';
import { authenticate, requireAuth } from '../middleware/authenticate.js';
import { authLimiter, forgotPasswordLimiter } from '../middleware/rateLimit.js';
import {
  forgotPasswordSchema,
  loginSchema,
  refreshSchema,
  registerSchema,
  resetPasswordSchema,
} from '../validators/auth.js';
import { changePasswordSchema } from '../validators/users.js';
import * as authController from '../controllers/authController.js';

const router = Router();

router.post('/register', authLimiter, validate(registerSchema), authController.register);
router.post('/login', authLimiter, validate(loginSchema), authController.login);
router.post('/refresh', validate(refreshSchema), authController.refresh);
router.post(
  '/logout',
  authenticate as never,
  requireAuth as never,
  validate(refreshSchema),
  authController.logout,
);
router.get('/me', authenticate as never, requireAuth as never, authController.me);
router.post(
  '/forgot-password',
  forgotPasswordLimiter,
  validate(forgotPasswordSchema),
  authController.forgotPassword,
);
router.post('/reset-password', authLimiter, validate(resetPasswordSchema), authController.resetPassword);
router.post(
  '/change-password',
  authLimiter,
  authenticate as never,
  requireAuth as never,
  validate(changePasswordSchema),
  authController.changePassword,
);

export default router;
