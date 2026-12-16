import { Router } from 'express';
import { requireAdminRole } from '../admin/admin.middleware';
import { getSourcesHandler, runIngestionHandler } from './governance.controller';

const router = Router();
router.use(requireAdminRole);

router.get('/sources', getSourcesHandler);
router.post('/ingestion/run', runIngestionHandler);

export default router;
