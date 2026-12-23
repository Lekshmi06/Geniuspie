import { z } from 'zod';

export const SOURCE_CATEGORIES = ['SCHOLARSHIP', 'ADMISSION', 'BOTH'] as const;
export type SourceCategory = (typeof SOURCE_CATEGORIES)[number];

export const SOURCE_TRUST_LEVELS = [
  'OFFICIAL_GOV',
  'UNIVERSITY',
  'VERIFIED_AGGREGATOR'
] as const;
export type SourceTrustLevel = (typeof SOURCE_TRUST_LEVELS)[number];

export const SOURCE_RUN_STATUSES = ['SUCCESS', 'PARTIAL', 'FAILED'] as const;
export type SourceRunStatus = (typeof SOURCE_RUN_STATUSES)[number];

export const sourceRegistryDTOSchema = z.object({
  id: z.string(),
  sourceId: z.string(),
  name: z.string(),
  baseUrl: z.string(),
  country: z.string(),
  category: z.enum(SOURCE_CATEGORIES),
  trustLevel: z.enum(SOURCE_TRUST_LEVELS),
  enabled: z.boolean(),
  lastRunAt: z.string().optional(),
  lastStatus: z.enum(SOURCE_RUN_STATUSES).optional(),
  itemsDiscoveredCount: z.number().int().min(0)
});
export type SourceRegistryDTO = z.infer<typeof sourceRegistryDTOSchema>;

export const INGESTION_TRIGGERS = ['SCHEDULED', 'MANUAL_ADMIN'] as const;
export type IngestionTrigger = (typeof INGESTION_TRIGGERS)[number];

export const connectorRunStatSchema = z.object({
  source: z.string(),
  fetchedCount: z.number().int().min(0),
  stagedCount: z.number().int().min(0),
  duplicatesSkipped: z.number().int().min(0),
  errors: z.array(z.string()),
  lastRunAt: z.string()
});
export type ConnectorRunStat = z.infer<typeof connectorRunStatSchema>;

export const ingestionRunSummaryDTOSchema = z.object({
  jobId: z.string(),
  triggeredBy: z.enum(INGESTION_TRIGGERS),
  startedAt: z.string(),
  finishedAt: z.string(),
  sourcesScanned: z.number().int().min(0),
  newStagingItems: z.number().int().min(0),
  expiredOpportunitiesClosed: z.number().int().min(0),
  brokenLinksFlagged: z.number().int().min(0),
  errors: z.array(z.string()),
  connectorStats: z.array(connectorRunStatSchema).optional()
});
export type IngestionRunSummaryDTO = z.infer<typeof ingestionRunSummaryDTOSchema>;
