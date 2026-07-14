import process from "node:process";
import { detectDefaults, type EnrichmentDefaults } from "./enrich.js";
import type { IngestService, LogRecord } from "./ingest.js";

/** Configures a {@link BufferedIngester}. All fields are optional. */
export interface BufferOptions {
  /** Flush once this many records are buffered (default 100). */
  batchSize?: number;
  /** Force a periodic flush every N ms (default 2000). 0 disables the timer. */
  flushIntervalMs?: number;
  /** Cap the in-memory queue; enqueue drops when full (default 10000). */
  maxQueue?: number;
  /** Stamp auto-detected environment metadata onto every event (default true). */
  autoEnrich?: boolean;
  /** Observe background send failures and dropped events. */
  onError?: (err: unknown) => void;
}

/**
 * A non-blocking, batched wrapper around {@link IngestService}. `log`/`enqueue`
 * return immediately and buffer in memory; a background timer (and a size
 * trigger) ships events via `POST /v1/ingest/batch`. Logging never stalls the
 * caller, and a network failure never rejects into the host app. Every event is
 * enriched from the environment unless `autoEnrich` is false.
 *
 * Call {@link close} on graceful shutdown to flush the buffer and stop the timer.
 */
export class BufferedIngester {
  readonly #svc: IngestService;
  readonly #defaults: EnrichmentDefaults;
  readonly #autoEnrich: boolean;
  readonly #batchSize: number;
  readonly #maxQueue: number;
  readonly #onError?: (err: unknown) => void;
  readonly #timer?: ReturnType<typeof setInterval>;

  #queue: LogRecord[] = [];
  #flushing: Promise<void> | null = null;
  #closed = false;

  constructor(svc: IngestService, opts: BufferOptions = {}) {
    this.#svc = svc;
    this.#batchSize = opts.batchSize ?? 100;
    this.#maxQueue = opts.maxQueue ?? 10_000;
    this.#autoEnrich = opts.autoEnrich ?? true;
    this.#onError = opts.onError;
    this.#defaults = this.#autoEnrich ? detectDefaults() : {};

    const interval = opts.flushIntervalMs ?? 2000;
    if (interval > 0) {
      this.#timer = setInterval(() => void this.flush(), interval);
      // Don't keep the event loop alive just for the flusher.
      this.#timer.unref?.();
    }
  }

  /** Build and enqueue one event (non-blocking); extra fields are top-level. */
  log(service: string, message: string, extra: Record<string, unknown> = {}): void {
    const level = typeof extra.level === "string" ? extra.level : "info";
    this.enqueue({ ...extra, service, message, level } as LogRecord);
  }

  /** Queue a record for background delivery. Never blocks; drops when full. */
  enqueue(record: LogRecord): void {
    if (this.#closed) return;
    if (this.#queue.length >= this.#maxQueue) {
      this.#onError?.(new Error("qeetlogs: buffered queue full, event dropped"));
      return;
    }
    this.#queue.push(this.#enrich(record));
    if (this.#queue.length >= this.#batchSize) void this.flush();
  }

  /**
   * Fill empty or missing enrichment fields from the auto-detected defaults.
   * Values the caller set explicitly are never overwritten (matching the Go SDK).
   */
  #enrich(record: LogRecord): LogRecord {
    if (!this.#autoEnrich) return record;
    const out: LogRecord = { ...record };
    for (const [k, v] of Object.entries(this.#defaults)) {
      const cur = (out as Record<string, unknown>)[k];
      if (cur === undefined || cur === "") (out as Record<string, unknown>)[k] = v;
    }
    return out;
  }

  /**
   * Drain everything queued so far. Calls are serialized: each flush chains after
   * any in-flight one and drains until the queue is empty, so events enqueued
   * mid-send are never stranded.
   */
  async flush(): Promise<void> {
    const drain = async (): Promise<void> => {
      while (this.#queue.length > 0) {
        const batch = this.#queue.splice(0, this.#queue.length);
        try {
          await this.#svc.batch(batch);
        } catch (err) {
          this.#onError?.(err);
        }
      }
    };
    this.#flushing = (this.#flushing ?? Promise.resolve()).then(drain, drain);
    return this.#flushing;
  }

  /** Flush the buffer and stop the background timer. Call on graceful shutdown. */
  async close(): Promise<void> {
    this.#closed = true;
    if (this.#timer) clearInterval(this.#timer);
    await this.flush();
  }

  /**
   * Install process-level handlers so crashes are captured as events. Uncaught
   * exceptions are logged as `fatal`, flushed, then re-thrown by exiting non-zero
   * (preserving default crash behaviour); unhandled rejections are logged.
   */
  installErrorHandlers(service: string = this.#defaults.service ?? "app"): void {
    process.on("uncaughtException", (err: Error) => {
      this.enqueue({ service, level: "fatal", message: String(err?.stack ?? err), uncaught: true });
      void this.close().finally(() => process.exit(1));
    });
    process.on("unhandledRejection", (reason: unknown) => {
      this.enqueue({ service, level: "error", message: `unhandledRejection: ${String(reason)}`, unhandled_rejection: true });
    });
  }
}
