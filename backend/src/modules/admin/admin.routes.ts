import { Router } from 'express';
import { requireAdminRole } from './admin.middleware';
import {
  listStagingHandler,
  submitStagingHandler,
  promoteStagingHandler,
  rejectStagingHandler
} from './admin.controller';

const router = Router();

router.use(requireAdminRole);

router.get('/staging', listStagingHandler);
router.post('/staging', submitStagingHandler);
router.post('/promote/:stagingId', promoteStagingHandler);
router.post('/reject/:stagingId', rejectStagingHandler);

export default router;
