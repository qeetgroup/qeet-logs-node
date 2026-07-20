export { QeetLogs } from "./client/index.js";
export type { QeetLogsConfig } from "./client/index.js";

export { ApiError, NetworkError } from "./errors/index.js";
export type { Logger } from "./types/common.js";
export { SDK_VERSION } from "./version.js";

export { IngestService, BufferedIngester, detectDefaults } from "./ingest/index.js";
export type { LogRecord, MetricRecord, SpanRecord, IngestResult, BufferOptions, EnrichmentDefaults } from "./ingest/index.js";

export { QueryService, TailService, PromQLService, ChangesService, InvestigationService } from "./query/index.js";
export type {
  QueryParams,
  QueryResult,
  LogEntry,
  NLQueryResult,
  TailOptions,
  PromResult,
  PromInstantParams,
  PromRangeParams,
  ChangeEvent,
  ChangeCreated,
  ListChangesParams,
  TopologyGraph,
  TopologyNode,
  TopologyEdge,
  TimelineEvent,
  Incident,
  RCAResult,
  RCACandidate,
  OverlayMarker,
  TopologyParams,
  TimelineParams,
  IncidentParams,
  RCAParams,
  OverlayParams,
} from "./query/index.js";

export {
  APIKeysService,
  AlertRulesService,
  RetentionService,
  TransformService,
  DashboardsService,
  SavedSearchesService,
  DLQService,
  QuotaService,
  ErasureService,
  AuditService,
  SharedService,
} from "./admin/index.js";
export type {
  Scope,
  APIKey,
  CreateAPIKeyInput,
  AlertChannel,
  AlertRule,
  RetentionConfig,
  TransformProgram,
  DashboardPanel,
  Dashboard,
  ShareResult,
  SuggestedDashboardPanel,
  SuggestedDashboard,
  SuggestedDashboards,
  SavedSearch,
  ErasureInput,
  ErasureRequest,
  QuotaUsage,
  DLQEvent,
  DLQPage,
  AuditEntry,
} from "./admin/index.js";
