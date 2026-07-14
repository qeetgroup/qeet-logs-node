import { AuditService, AlertRulesService, APIKeysService, DashboardsService, DLQService, ErasureService, QuotaService, RetentionService, SavedSearchesService, SharedService, TransformService } from "@/admin/index.js";
import { ChangesService, InvestigationService, PromQLService, QueryService, TailService } from "@/query/index.js";
import { BufferedIngester, type BufferOptions, IngestService } from "@/ingest/index.js";
import { DEFAULT_BASE_URL, DEFAULT_INGEST_BASE_URL, Transport } from "@/transport/http.js";
import { authHeaders, type QeetLogsConfig } from "./config.js";

/**
 * The Qeet Logs API client. Construct once with `new QeetLogs(config)` and reuse
 * it; it is safe for concurrent use. Every resource sits directly on the instance
 * as a property — the banners group them for documentation only.
 */
export class QeetLogs {
  // Ingest — write path (targets the ingest gateway host).
  readonly ingest: IngestService;

  // Query & investigation — read path (targets the query/admin API host).
  readonly query: QueryService;
  readonly tail: TailService;
  readonly promql: PromQLService;
  readonly changes: ChangesService;
  readonly investigation: InvestigationService;

  // Administration.
  readonly apiKeys: APIKeysService;
  readonly alertRules: AlertRulesService;
  readonly retention: RetentionService;
  readonly transform: TransformService;
  readonly dashboards: DashboardsService;
  readonly savedSearches: SavedSearchesService;
  readonly dlq: DLQService;
  readonly quota: QuotaService;
  readonly erasure: ErasureService;
  readonly audit: AuditService;

  // Shared — public, unauthenticated reads.
  readonly shared: SharedService;

  constructor(config: QeetLogsConfig = {}) {
    const common = (baseUrl: string) =>
      new Transport({
        apiKey: config.apiKey,
        bearerToken: config.bearerToken,
        baseUrl,
        timeoutMs: config.timeoutMs,
        maxRetries: config.maxRetries,
        headers: config.headers,
        userAgent: config.userAgent,
        logger: config.logger,
        fetch: config.fetch,
      });

    const api = common(config.baseUrl ?? DEFAULT_BASE_URL);
    const ingest = common(config.ingestBaseUrl ?? DEFAULT_INGEST_BASE_URL);

    this.ingest = new IngestService(ingest);

    this.query = new QueryService(api);
    this.tail = new TailService(api.getBaseUrl(), authHeaders(config));
    this.promql = new PromQLService(api);
    this.changes = new ChangesService(api);
    this.investigation = new InvestigationService(api);

    this.apiKeys = new APIKeysService(api);
    this.alertRules = new AlertRulesService(api);
    this.retention = new RetentionService(api);
    this.transform = new TransformService(api);
    this.dashboards = new DashboardsService(api);
    this.savedSearches = new SavedSearchesService(api);
    this.dlq = new DLQService(api);
    this.quota = new QuotaService(api);
    this.erasure = new ErasureService(api);
    this.audit = new AuditService(api);

    this.shared = new SharedService(api);
  }

  /**
   * Create a non-blocking, batched ingester bound to this client's ingest
   * service. `log`/`enqueue` return immediately and a background worker ships
   * batches; call `close()` on shutdown to flush. See {@link BufferedIngester}.
   */
  buffered(opts?: BufferOptions): BufferedIngester {
    return new BufferedIngester(this.ingest, opts);
  }
}
