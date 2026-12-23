import { Response } from 'express';
import { sendApiResponse } from '../questions/response.helper';
import { RequestWithAuth } from '../auth/auth.middleware';
import { ReportServiceError, buildDiagnosticReport } from './report.service';
import { buildDiagnosticReportHtml } from './report-html.builder';

function handleReportError(res: Response, err: unknown, fallback: string): void {
  if (err instanceof ReportServiceError) {
    sendApiResponse(res, err.statusCode, null, {
      code: err.code,
      message: err.message
    });
    return;
  }
  const msg = err instanceof Error ? err.message : fallback;
  sendApiResponse(res, 500, null, { code: 'INTERNAL_ERROR', message: msg });
}

export async function getDiagnosticReportJsonHandler(
  req: RequestWithAuth,
  res: Response
): Promise<void> {
  try {
    const userId = req.authUser?.userId;
    if (!userId) {
      sendApiResponse(res, 401, null, {
        code: 'UNAUTHORIZED',
        message: 'Authentication required.'
      });
      return;
    }
    const report = await buildDiagnosticReport(userId);
    sendApiResponse(res, 200, report);
  } catch (err) {
    handleReportError(res, err, 'Failed to generate diagnostic report.');
  }
}

export async function downloadDiagnosticReportHtmlHandler(
  req: RequestWithAuth,
  res: Response
): Promise<void> {
  try {
    const userId = req.authUser?.userId;
    if (!userId) {
      sendApiResponse(res, 401, null, {
        code: 'UNAUTHORIZED',
        message: 'Authentication required.'
      });
      return;
    }
    const isPreview = req.query.preview === 'true';
    const autoPrint = req.query.autoprint === 'true';
    const report = await buildDiagnosticReport(userId);
    const html = buildDiagnosticReportHtml(report, { autoPrint });

    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      isPreview
        ? 'inline; filename="GeniusPie-65-Page-Report.html"'
        : 'attachment; filename="GeniusPie-65-Page-Report.html"'
    );
    res.status(200).send(html);
  } catch (err) {
    handleReportError(res, err, 'Failed to render diagnostic report HTML.');
  }
}
