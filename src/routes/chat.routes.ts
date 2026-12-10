import { Router } from 'express';
import {
  chatController,
  startConversationSchema,
  sendMessageSchema,
} from '../controllers/chat.controller';
import { authenticate } from '../middlewares/auth.middleware';
import { validate } from '../middlewares/validate.middleware';

const router = Router();

router.use(authenticate);

router.post('/conversations', validate(startConversationSchema), chatController.startConversation);
router.get('/conversations', chatController.getConversations);
router.get('/conversations/:id/messages', chatController.getMessages);
router.post('/conversations/:id/messages', validate(sendMessageSchema), chatController.sendMessage);
router.post('/conversations/:id/read', chatController.markAsRead);

export default router;
