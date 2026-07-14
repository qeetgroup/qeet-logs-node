import type { QueryParams as WireQuery } from "@/transport/fetch.js";
import type { Transport } from "@/transport/http.js";

export interface TopologyNode {
  service: string;
  call_count: number;
  error_count: number;
  coverage: "full" | "traces-only" | "logs-only";
}
export interface TopologyEdge {
  caller: string;
  callee: string;
  call_count: number;
  error_count: number;
  p95_ms: number;
}
export interface TopologyGraph {
  nodes: TopologyNode[];
  edges: TopologyEdge[];
  focus?: string;
  blast_radius?: string[];
}

export interface TimelineEvent {
  kind: "log" | "span" | "deploy";
  timestamp: string;
  service: string;
  level?: string;
  message?: string;
  trace_id?: string;
  span_id?: string;
  duration_ms?: number;
  status_code?: string;
  deploy_id?: string;
  git_sha?: string;
}

export interface Incident {
  id: string;
  tenant_id: string;
  fingerprint: string;
  title: string;
  service: string;
  severity: "low" | "medium" | "high" | "critical";
  confidence: number;
  status: "open" | "resolved";
  signal_count: number;
  paged: boolean;
  deploy_id: string | null;
  correlated_rules: string[];
  opened_at: string;
  last_seen: string;
  resolved_at: string | null;
}

export interface RCACandidate {
  kind: "deploy" | "dependency";
  score: number;
  service: string;
  deploy_id?: string;
  git_sha?: string;
  evidence?: Record<string, unknown>;
}
export interface RCAResult {
  service: string;
  since: string;
  candidates: RCACandidate[];
}

export interface OverlayMarker {
  kind: "deploy" | "incident_open" | "incident_resolved";
  timestamp: string;
  service: string;
  label: string;
  meta?: Record<string, unknown>;
}

export interface TopologyParams {
  sinceSeconds?: number;
  service?: string;
}
export interface TimelineParams {
  traceId?: string;
  service?: string;
  since?: string;
  includeInfo?: boolean;
}
export interface IncidentParams {
  status?: "open" | "resolved" | "all";
  service?: string;
  limit?: number;
}
export interface RCAParams {
  service?: string;
  incidentId?: string;
  since?: string;
}
export interface OverlayParams {
  from?: string | Date;
  to?: string | Date;
  service?: string;
}

/** Correlation-first read endpoints (scope: logs:read). */
export class InvestigationService {
  constructor(private readonly t: Transport) {}

  topology(params: TopologyParams = {}): Promise<TopologyGraph> {
    return this.t.get<TopologyGraph>("/v1/topology", { query: { since: params.sinceSeconds, service: params.service } });
  }

  async timeline(params: TimelineParams = {}): Promise<TimelineEvent[]> {
    const query: WireQuery = {
      trace_id: params.traceId,
      service: params.service,
      since: params.since,
      include_info: params.includeInfo,
    };
    const res = await this.t.get<{ count: number; events: TimelineEvent[] }>("/v1/timeline", { query });
    return res.events ?? [];
  }

  async incidents(params: IncidentParams = {}): Promise<Incident[]> {
    const res = await this.t.get<{ count: number; incidents: Incident[] }>("/v1/incidents", {
      query: { status: params.status, service: params.service, limit: params.limit },
    });
    return res.incidents ?? [];
  }

  rca(params: RCAParams = {}): Promise<RCAResult> {
    return this.t.get<RCAResult>("/v1/rca", { query: { service: params.service, incident_id: params.incidentId, since: params.since } });
  }

  async overlays(params: OverlayParams = {}): Promise<OverlayMarker[]> {
    const query: WireQuery = {
      from: params.from instanceof Date ? params.from.toISOString() : params.from,
      to: params.to instanceof Date ? params.to.toISOString() : params.to,
      service: params.service,
    };
    const res = await this.t.get<{ markers: OverlayMarker[] }>("/v1/overlays", { query });
    return res.markers ?? [];
  }
}
