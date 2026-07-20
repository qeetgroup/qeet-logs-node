export type Scope = "logs:ingest" | "logs:read" | "logs:query" | "logs:admin" | "logs:platform";

export interface APIKey {
  id: string;
  name: string;
  scopes: Scope[];
  prefix?: string;
  /** Present only in the create response — store it, it can't be retrieved again. */
  key?: string;
  created_at?: string;
}

export interface CreateAPIKeyInput {
  name: string;
  scopes: Scope[];
}

export interface AlertChannel {
  type: "webhook" | "notify";
  target: string;
}

export interface AlertRule {
  id?: string;
  tenant_id?: string;
  name: string;
  kind: "threshold" | "absence";
  query: string;
  threshold_count: number;
  window_minutes: number;
  service?: string | null;
  channels: AlertChannel[];
  created_at?: string;
}

export interface RetentionConfig {
  tenant_id?: string;
  retention_days: number;
  pii_mask_fields?: Record<string, "mask" | "hash" | "drop_field" | "drop_record">;
  updated_at?: string;
}

export interface TransformProgram {
  program: string;
  version?: number;
  enabled: boolean;
}

export interface DashboardPanel {
  id: string;
  kind: "line" | "bar" | "table" | "stat";
  title: string;
  query: string;
}

export interface Dashboard {
  id?: string;
  tenant_id?: string;
  name: string;
  panels?: DashboardPanel[];
  share_token?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface ShareResult {
  token: string;
  path: string;
}

export interface SuggestedDashboardPanel {
  id: string;
  title: string;
  type: "timeseries" | "stat" | "bar" | "table";
  query: string;
  description?: string;
}

export interface SuggestedDashboard {
  name: string;
  description: string;
  kind: "service-health" | "error-hotspots" | "traffic-overview" | "latency";
  /** Confidence in the suggestion, 0..1. */
  confidence: number;
  reason: string;
  panels: SuggestedDashboardPanel[];
}

export interface SuggestedDashboards {
  window_seconds: number;
  generated_at: string;
  suggestions: SuggestedDashboard[];
}

export interface SavedSearch {
  id?: string;
  tenant_id?: string;
  name: string;
  query: string;
  created_at?: string;
}

export interface ErasureInput {
  user_linkage_key?: string;
  time_from?: string;
  time_to?: string;
}

export interface ErasureRequest {
  id: string;
  tenant_id: string;
  user_linkage_key?: string;
  time_from?: string;
  time_to?: string;
  status: "pending" | "completed" | "failed";
  receipt?: Record<string, unknown>;
  requested_at: string;
  completed_at: string | null;
}

export interface QuotaUsage {
  tenant_id: string;
  period_start: string;
  period_end: string;
  events: number;
  bytes_stored: number;
  retention_days: number;
}

export interface DLQEvent {
  id: string;
  tenant_id: string;
  payload?: Record<string, unknown>;
  error_msg?: string;
  attempt: number;
  status: "pending" | "replayed" | "dropped";
  created_at: string;
  replayed_at: string | null;
}

export interface DLQPage {
  events: DLQEvent[];
  total: number;
}

export interface AuditEntry {
  id: string;
  tenant_id: string;
  actor: string;
  action: string;
  resource: string;
  resource_id: string;
  status: "ok" | "denied" | "error";
  ip: string;
  user_agent: string;
  created_at: string;
}
