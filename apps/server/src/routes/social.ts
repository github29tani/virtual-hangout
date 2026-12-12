import { Router } from 'express';
import { authenticate } from '../middleware/authenticate.js';
import * as sc from '../controllers/socialController.js';

const router = Router();
router.use(authenticate);

// Friends
router.get('/friends', sc.getFriends);
router.get('/friends/requests', sc.getFriendRequests);
router.post('/friends/requests', sc.sendFriendRequest);
router.patch('/friends/requests/:requestId', sc.respondFriendRequest);
router.post('/friends/requests/:requestId/cancel', sc.cancelFriendRequest);
router.delete('/friends/:userId', sc.removeFriend);
router.post('/users/:userId/block', sc.blockUser);
router.delete('/users/:userId/block', sc.unblockUser);
router.get('/users/me/blocks', sc.getBlocks);

// Conversations / DMs
router.get('/conversations', sc.getConversations);
router.post('/conversations', sc.getOrCreateConversation);
router.get('/conversations/:conversationId/messages', sc.getDMs);
router.post('/conversations/:conversationId/messages', sc.sendDM);
router.post('/conversations/:conversationId/read', sc.markConversationRead);

// Notifications
router.get('/notifications', sc.getNotifications);
router.patch('/notifications/:id/read', sc.markNotificationRead);
router.post('/notifications/read-all', sc.markAllNotificationsRead);
router.delete('/notifications/:id', sc.deleteNotification);

// Reports
router.post('/reports', sc.createReport);

export default router;
