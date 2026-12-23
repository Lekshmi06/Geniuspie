import { Router } from 'express';
import { requireAuth } from '../auth/auth.middleware';
import {
  getPreTestIntakeHandler,
  savePreTestIntakeHandler
} from './pretest.controller';

const router = Router();

router.use(requireAuth);

router.get('/intake', getPreTestIntakeHandler);
router.post('/intake', savePreTestIntakeHandler);

export const pretestRouter = router;
