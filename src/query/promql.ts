import type { Transport } from "@/transport/http.js";

/** The Prometheus HTTP API envelope. `data` shape depends on the result type. */
export interface PromResult {
  status: "success" | "error";
  data?: unknown;
  errorType?: string;
  error?: string;
  warnings?: string[];
}

export interface PromInstantParams {
  query: string;
  time?: string;
}

export interface PromRangeParams {
  query: string;
  start?: string;
  end?: string;
  step?: string;
}

/** Prometheus-HTTP-API-compatible query surface over the metrics store (logs:read). */
export class PromQLService {
  constructor(private readonly t: Transport) {}

  /** Instant query (GET /api/v1/query). */
  instantQuery(params: PromInstantParams): Promise<PromResult> {
    return this.t.get<PromResult>("/api/v1/query", { query: { query: params.query, time: params.time } });
  }

  /** Range query (GET /api/v1/query_range). */
  rangeQuery(params: PromRangeParams): Promise<PromResult> {
    return this.t.get<PromResult>("/api/v1/query_range", {
      query: { query: params.query, start: params.start, end: params.end, step: params.step },
    });
  }
}
