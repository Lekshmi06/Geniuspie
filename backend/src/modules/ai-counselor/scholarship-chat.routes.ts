import { Router } from 'express';
import { scholarshipChatHandler } from './scholarship-chat.controller';

const router = Router();
router.post('/scholarship-chat', scholarshipChatHandler);

export default router;
