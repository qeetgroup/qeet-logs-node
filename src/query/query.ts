import type { QueryParams as WireQuery } from "@/transport/fetch.js";
import type { Transport } from "@/transport/http.js";

export interface QueryParams {
  /** LogQL++ statement, e.g. `SELECT service, count() FROM logs WHERE level="error" GROUP BY service`. */
  q: string;
  from?: string | Date;
  to?: string | Date;
  /** Rows to return (server default 100, max 1000). */
  limit?: number;
  /** Comma-separated service filter. */
  services?: string;
  level?: string;
}

/**
 * The JSON query response: a column list, a row count, and generic rows (a
 * LogQL++ query may SELECT arbitrary columns/aggregates, so rows are not a fixed
 * shape).
 */
export interface QueryResult {
  columns: string[];
  count: number;
  rows: Record<string, unknown>[];
}

/** The conventional shape of a `logs`-table row (a convenience for typing rows). */
export interface LogEntry {
  id: string;
  tenant_id: string;
  timestamp: string;
  service: string;
  environment?: string;
  level: string;
  message: string;
  body?: string;
  trace_id?: string;
  span_id?: string;
}

export interface NLQueryResult {
  loqlpp: string;
  explanation: string;
}

function toWire(p: QueryParams): WireQuery {
  return {
    q: p.q,
    from: p.from instanceof Date ? p.from.toISOString() : p.from,
    to: p.to instanceof Date ? p.to.toISOString() : p.to,
    limit: p.limit,
    services: p.services,
    level: p.level,
  };
}

/** Runs LogQL++ queries against stored logs/metrics/traces (scope: logs:read). */
export class QueryService {
  constructor(private readonly t: Transport) {}

  /** Runs a query and returns the JSON result (columns/count/rows). */
  query(params: QueryParams): Promise<QueryResult> {
    return this.t.get<QueryResult>("/v1/query", { query: toWire(params) });
  }

  /** Runs a query and returns the raw CSV text (?format=csv). */
  csv(params: QueryParams): Promise<string> {
    return this.t.get<string>("/v1/query", { query: { ...toWire(params), format: "csv" }, raw: true });
  }

  /** Runs a query and returns the raw NDJSON text (?format=ndjson). */
  ndjson(params: QueryParams): Promise<string> {
    return this.t.get<string>("/v1/query", { query: { ...toWire(params), format: "ndjson" }, raw: true });
  }

  /** Translates a free-text question to LogQL++ via Claude (POST /v1/query/nl). */
  nl(question: string): Promise<NLQueryResult> {
    return this.t.post<NLQueryResult>("/v1/query/nl", { query: question });
  }

  /** Returns the tenant's Qeet ID auth-event stream (columns/count/rows). */
  authEvents(): Promise<QueryResult> {
    return this.t.get<QueryResult>("/v1/auth-events");
  }
}
