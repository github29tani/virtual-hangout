import { Router } from 'express';
import authRouter from './auth.js';
import usersRouter from './users.js';
import roomsRouter from './rooms.js';

const router = Router();

router.get('/health', (_req, res) => {
  res.json({ success: true, data: { status: 'ok', uptime: process.uptime() } });
});

router.use('/auth', authRouter);
router.use('/users', usersRouter);
router.use('/rooms', roomsRouter);

export default router;
