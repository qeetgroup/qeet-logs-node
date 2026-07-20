import type { Transport } from "@/transport/http.js";
import type {
  APIKey,
  AlertRule,
  AuditEntry,
  CreateAPIKeyInput,
  Dashboard,
  DLQPage,
  ErasureInput,
  ErasureRequest,
  QuotaUsage,
  RetentionConfig,
  SavedSearch,
  ShareResult,
  SuggestedDashboards,
  TransformProgram,
} from "./models.js";

/** Tenant API keys (scope: logs:admin). */
export class APIKeysService {
  constructor(private readonly t: Transport) {}
  /** Issues a new API key; the full key value is returned once, in `key`. */
  create(input: CreateAPIKeyInput): Promise<APIKey> {
    return this.t.post<APIKey>("/v1/admin/api-keys", input);
  }
  async list(): Promise<APIKey[]> {
    const res = await this.t.get<{ keys: APIKey[] }>("/v1/admin/api-keys");
    return res.keys ?? [];
  }
  revoke(id: string): Promise<void> {
    return this.t.delete(`/v1/admin/api-keys/${encodeURIComponent(id)}`);
  }
}

/** Threshold/absence alert rules (scope: logs:admin). */
export class AlertRulesService {
  constructor(private readonly t: Transport) {}
  create(rule: AlertRule): Promise<AlertRule> {
    return this.t.post<AlertRule>("/v1/admin/alert-rules", rule);
  }
  async list(): Promise<AlertRule[]> {
    const res = await this.t.get<{ rules: AlertRule[] }>("/v1/admin/alert-rules");
    return res.rules ?? [];
  }
  delete(id: string): Promise<void> {
    return this.t.delete(`/v1/admin/alert-rules/${encodeURIComponent(id)}`);
  }
}

/** Retention config (scope: logs:admin). */
export class RetentionService {
  constructor(private readonly t: Transport) {}
  get(): Promise<RetentionConfig> {
    return this.t.get<RetentionConfig>("/v1/admin/retention");
  }
  update(config: RetentionConfig): Promise<RetentionConfig> {
    return this.t.put<RetentionConfig>("/v1/admin/retention", config);
  }
}

/** Per-tenant remap/transform program (scope: logs:admin). */
export class TransformService {
  constructor(private readonly t: Transport) {}
  get(): Promise<TransformProgram> {
    return this.t.get<TransformProgram>("/v1/admin/transform");
  }
  upsert(program: TransformProgram): Promise<TransformProgram> {
    return this.t.put<TransformProgram>("/v1/admin/transform", program);
  }
}

/** Dashboards and public share tokens (scope: logs:admin). */
export class DashboardsService {
  constructor(private readonly t: Transport) {}
  create(dashboard: Dashboard): Promise<Dashboard> {
    return this.t.post<Dashboard>("/v1/admin/dashboards", dashboard);
  }
  async list(): Promise<Dashboard[]> {
    const res = await this.t.get<{ dashboards: Dashboard[] }>("/v1/admin/dashboards");
    return res.dashboards ?? [];
  }
  get(id: string): Promise<Dashboard> {
    return this.t.get<Dashboard>(`/v1/admin/dashboards/${encodeURIComponent(id)}`);
  }
  update(id: string, dashboard: Dashboard): Promise<Dashboard> {
    return this.t.put<Dashboard>(`/v1/admin/dashboards/${encodeURIComponent(id)}`, dashboard);
  }
  delete(id: string): Promise<void> {
    return this.t.delete(`/v1/admin/dashboards/${encodeURIComponent(id)}`);
  }
  /** Mints (or returns the existing) public share token. Read it via `client.shared`. */
  share(id: string): Promise<ShareResult> {
    return this.t.post<ShareResult>(`/v1/admin/dashboards/${encodeURIComponent(id)}/share`);
  }
  /**
   * Ranked, ready-to-save dashboard suggestions derived from the tenant's activity
   * over the trailing `windowSeconds` (default 3600). Nothing is persisted — save
   * one by passing it to `create`.
   */
  suggested(windowSeconds?: number): Promise<SuggestedDashboards> {
    return this.t.get<SuggestedDashboards>("/v1/admin/dashboards/suggested", { query: { window: windowSeconds } });
  }
}

/** Saved LogQL++ searches (scope: logs:admin). */
export class SavedSearchesService {
  constructor(private readonly t: Transport) {}
  create(search: SavedSearch): Promise<SavedSearch> {
    return this.t.post<SavedSearch>("/v1/admin/saved-searches", search);
  }
  async list(): Promise<SavedSearch[]> {
    const res = await this.t.get<{ searches: SavedSearch[] }>("/v1/admin/saved-searches");
    return res.searches ?? [];
  }
  delete(id: string): Promise<void> {
    return this.t.delete(`/v1/admin/saved-searches/${encodeURIComponent(id)}`);
  }
}

/** Dead-letter queue (scope: logs:admin). */
export class DLQService {
  constructor(private readonly t: Transport) {}
  list(): Promise<DLQPage> {
    return this.t.get<DLQPage>("/v1/admin/dlq");
  }
  replay(id: string): Promise<void> {
    return this.t.post<void>(`/v1/admin/dlq/${encodeURIComponent(id)}/replay`);
  }
  drop(id: string): Promise<void> {
    return this.t.delete(`/v1/admin/dlq/${encodeURIComponent(id)}`);
  }
}

/** Tenant usage (scope: logs:admin). */
export class QuotaService {
  constructor(private readonly t: Transport) {}
  usage(): Promise<QuotaUsage> {
    return this.t.get<QuotaUsage>("/v1/admin/quota/usage");
  }
}

/** DPDP/GDPR erasure requests (scope: logs:admin). */
export class ErasureService {
  constructor(private readonly t: Transport) {}
  create(input: ErasureInput): Promise<ErasureRequest> {
    return this.t.post<ErasureRequest>("/v1/admin/erasure", input);
  }
  async list(): Promise<ErasureRequest[]> {
    const res = await this.t.get<{ requests: ErasureRequest[] }>("/v1/admin/erasure");
    return res.requests ?? [];
  }
}

/** Tamper-evident audit log (scope: logs:admin). */
export class AuditService {
  constructor(private readonly t: Transport) {}
  async list(params: { limit?: number } = {}): Promise<AuditEntry[]> {
    const res = await this.t.get<{ entries: AuditEntry[] }>("/v1/admin/audit", { query: { limit: params.limit } });
    return res.entries ?? [];
  }
}

/** Public, unauthenticated shared-dashboard reads. */
export class SharedService {
  constructor(private readonly t: Transport) {}
  /** Reads a shared dashboard by its public token (GET /shared/dashboards/{token}). */
  getDashboard(token: string): Promise<Dashboard> {
    return this.t.get<Dashboard>(`/shared/dashboards/${encodeURIComponent(token)}`);
  }
}
