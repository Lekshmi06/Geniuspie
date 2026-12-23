import { Opportunity, UniversityProgram } from '../knowledge-graph';
import type { FetchLike } from './connectors/scholarship-api.connector';

export function isIsoDateInPast(rawDate?: string | null, referenceDate = new Date()): boolean {
  if (!rawDate || !/^\d{4}-\d{2}-\d{2}$/.test(rawDate.trim())) {
    return false;
  }
  const todayIso = referenceDate.toISOString().slice(0, 10);
  return rawDate.trim() < todayIso;
}

export async function sweepExpiredListings(referenceDate = new Date()): Promise<{
  expiredOpportunitiesClosed: number;
  expiredProgramsClosed: number;
}> {
  const [activeOpps, activePrograms] = await Promise.all([
    Opportunity.find({ status: 'ACTIVE' }),
    UniversityProgram.find({ status: 'ACTIVE' })
  ]);

  let expiredOpportunitiesClosed = 0;
  for (const opp of activeOpps) {
    const effectiveDeadline = opp.timeline?.deadline || opp.deadline;
    if (isIsoDateInPast(effectiveDeadline, referenceDate)) {
      opp.status = 'EXPIRED';
      await opp.save();
      expiredOpportunitiesClosed += 1;
    }
  }

  let expiredProgramsClosed = 0;
  for (const prog of activePrograms) {
    if (isIsoDateInPast(prog.deadline, referenceDate)) {
      prog.status = 'EXPIRED';
      await prog.save();
      expiredProgramsClosed += 1;
    }
  }

  return { expiredOpportunitiesClosed, expiredProgramsClosed };
}

export async function verifyActiveLinks(
  fetchFn?: FetchLike
): Promise<{ checkedCount: number; brokenLinksFlagged: number; flaggedIds: string[] }> {
  const activeOpps = await Opportunity.find({ status: 'ACTIVE' }).limit(100);
  const flaggedIds: string[] = [];
  let checkedCount = 0;

  if (process.env.NODE_ENV === 'test' && !fetchFn) {
    return { checkedCount: 0, brokenLinksFlagged: 0, flaggedIds: [] };
  }

  const effectiveFetch = fetchFn ?? (fetch as unknown as FetchLike);

  for (const opp of activeOpps) {
    const url = opp.officialUrl || opp.applicationUrl;
    if (!url) continue;
    checkedCount += 1;

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    let reachable = false;
    try {
      const res = await effectiveFetch(url, {
        method: 'HEAD',
        signal: controller.signal
      });
      reachable = res.ok || res.status === 405;
    } catch {
      reachable = false;
    } finally {
      clearTimeout(timeout);
    }

    if (!reachable) {
      opp.needsReview = true;
      await opp.save();
      flaggedIds.push(opp.code);
    }
  }

  return {
    checkedCount,
    brokenLinksFlagged: flaggedIds.length,
    flaggedIds
  };
}
