import { Router } from 'express';
import authRouter from './auth.js';
import usersRouter from './users.js';
import roomsRouter from './rooms.js';
import messagesRouter from './messages.js';
import socialRouter from './social.js';
import adminRouter from './admin.js';
import { iceServersConfig } from '../socket/webrtc.js';

const router = Router();

router.get('/health', (_req, res) => {
  res.json({ success: true, data: { status: 'ok', uptime: process.uptime() } });
});

router.get('/webrtc/config', (_req, res) => {
  res.json({ success: true, data: iceServersConfig() });
});

router.use('/auth', authRouter);
router.use('/users', usersRouter);
router.use('/rooms', roomsRouter);
router.use('/messages', messagesRouter);
router.use('/', socialRouter);
router.use('/admin', adminRouter);

export default router;
