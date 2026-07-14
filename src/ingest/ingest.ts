import type { Transport } from "@/transport/http.js";

/**
 * A single structured log record. Recognised fields become typed columns; any
 * extra top-level keys are stored in the `body` column by the gateway. `service`
 * and `message` are the meaningful fields.
 */
export interface LogRecord {
  timestamp?: string | Date;
  service: string;
  level?: string;
  message: string;
  trace_id?: string;
  span_id?: string;
  environment?: string;
  git_sha?: string;
  deploy_id?: string;
  pr_number?: string;
  k8s_namespace?: string;
  k8s_pod?: string;
  k8s_node?: string;
  user_id?: string;
  /** Arbitrary extra flat fields (stored in the `body` column). */
  [extra: string]: unknown;
}

export interface MetricRecord {
  metric_name: string;
  metric_type?: "gauge" | "sum" | "histogram" | "exponential_histogram" | "summary";
  service: string;
  environment?: string;
  value: number;
  count?: number;
  sum?: number;
  timestamp?: string | Date;
  attributes?: Record<string, string>;
}

export interface SpanRecord {
  trace_id: string;
  span_id: string;
  parent_span_id?: string;
  service: string;
  environment?: string;
  name: string;
  start_time_unix_nano: number;
  end_time_unix_nano: number;
  attributes?: Record<string, string>;
}

/** The gateway's accept/drop/error tally (HTTP 202). */
export interface IngestResult {
  accepted: number;
  dropped: number;
  errors: number;
}

/**
 * The write path — targets the ingest gateway host and requires the `logs:ingest`
 * scope. Every method resolves with an `IngestResult`.
 */
export class IngestService {
  constructor(private readonly t: Transport) {}

  /** Ships a single structured log record (POST /v1/ingest). */
  log(record: LogRecord): Promise<IngestResult> {
    return this.t.post<IngestResult>("/v1/ingest", record);
  }

  /** Ships many records as newline-delimited JSON (POST /v1/ingest/batch). */
  batch(records: LogRecord[]): Promise<IngestResult> {
    if (records.length === 0) return Promise.resolve({ accepted: 0, dropped: 0, errors: 0 });
    const ndjson = records.map((r) => JSON.stringify(r)).join("\n") + "\n";
    return this.t.post<IngestResult>("/v1/ingest/batch", undefined, { rawBody: ndjson, rawContentType: "application/x-ndjson" });
  }

  /** Ships a Graylog Extended Log Format payload (POST /v1/ingest/gelf). */
  gelf(payload: unknown): Promise<IngestResult> {
    return this.t.post<IngestResult>("/v1/ingest/gelf", payload);
  }

  /** Ships a raw RFC 5424 syslog line (POST /v1/ingest/syslog). */
  syslog(line: string): Promise<IngestResult> {
    return this.t.post<IngestResult>("/v1/ingest/syslog", undefined, { rawBody: line, rawContentType: "text/plain" });
  }

  /** Ships a single metric data point (POST /v1/metrics). */
  metric(m: MetricRecord): Promise<IngestResult> {
    return this.t.post<IngestResult>("/v1/metrics", m);
  }

  /** Ships a single span (POST /v1/traces). */
  trace(span: SpanRecord): Promise<IngestResult> {
    return this.t.post<IngestResult>("/v1/traces", span);
  }

  /** Forwards an OTLP/HTTP ExportLogsServiceRequest as JSON (POST /v1/logs). */
  otlpLogs(payload: unknown): Promise<IngestResult> {
    return this.t.post<IngestResult>("/v1/logs", payload);
  }
  /** Forwards an OTLP/HTTP ExportMetricsServiceRequest as JSON (POST /v1/metrics). */
  otlpMetrics(payload: unknown): Promise<IngestResult> {
    return this.t.post<IngestResult>("/v1/metrics", payload);
  }
  /** Forwards an OTLP/HTTP ExportTraceServiceRequest as JSON (POST /v1/traces). */
  otlpTraces(payload: unknown): Promise<IngestResult> {
    return this.t.post<IngestResult>("/v1/traces", payload);
  }

  /**
   * Forwards a Prometheus remote_write request (POST /api/v1/write). `body` must be
   * the Snappy-compressed protobuf WriteRequest. Resolves with no value (204).
   */
  promWrite(body: Uint8Array): Promise<void> {
    return this.t.post<void>("/api/v1/write", undefined, {
      rawBody: body,
      rawContentType: "application/x-protobuf",
      extraHeaders: { "content-encoding": "snappy" },
    });
  }
}
