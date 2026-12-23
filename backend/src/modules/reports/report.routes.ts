import { Router } from 'express';
import { requireAuth } from '../auth/auth.middleware';
import {
  downloadDiagnosticReportHtmlHandler,
  getDiagnosticReportJsonHandler
} from './report.controller';

const router = Router();

router.use(requireAuth);

router.get('/diagnostic', getDiagnosticReportJsonHandler);
router.get('/diagnostic/download', downloadDiagnosticReportHtmlHandler);

export const reportsRouter = router;
