import { Router } from 'express';
import { authenticate } from '../middleware/authenticate.js';
import { deleteMessage } from '../controllers/chatController.js';

const router = Router();

router.use(authenticate);

router.delete('/:messageId', (req, res, next) => {
  deleteMessage(req as any, res).catch(next);
});

export default router;
