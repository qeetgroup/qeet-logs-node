import { ApiError } from "@/errors/index.js";
import type { Logger } from "@/types/common.js";
import { SDK_VERSION } from "@/version.js";
import { parseErrorBody } from "./errors.js";
import { buildUrl, rawFetch, type QueryParams } from "./fetch.js";
import { backoffMs, retryAfterMs, shouldRetry, sleep } from "./retry.js";

export const DEFAULT_BASE_URL = "https://api.logs.qeet.in";
export const DEFAULT_INGEST_BASE_URL = "https://ingest.logs.qeet.in";
const DEFAULT_TIMEOUT_MS = 30_000;
const DEFAULT_MAX_RETRIES = 2;
const MAX_RESPONSE_BYTES = 32 << 20; // 32 MiB — a query may return up to 1000 rows

/** Identifies the SDK, its version, and the runtime. */
export function userAgent(): string {
  return `qeet-logs-node/${SDK_VERSION} node/${process.version} (${process.platform}/${process.arch})`;
}

export interface TransportOptions {
  apiKey?: string;
  bearerToken?: string;
  baseUrl: string;
  timeoutMs?: number;
  maxRetries?: number;
  headers?: Record<string, string>;
  userAgent?: string;
  logger?: Logger;
  /** Overrides the fetch implementation entirely — mainly for tests. */
  fetch?: typeof fetch;
}

export interface RequestOptions {
  query?: QueryParams;
  body?: unknown;
  /** Sent verbatim with `rawContentType` instead of JSON-encoding `body` (e.g. an NDJSON batch). When set, `body` is ignored. */
  rawBody?: string | Uint8Array;
  rawContentType?: string;
  /** Extra headers for this request only (e.g. Content-Encoding). */
  extraHeaders?: Record<string, string>;
  /** When true, resolve with the raw response text instead of JSON (for CSV/NDJSON). */
  raw?: boolean;
  /** Governs whether a 5xx is retried (GET/DELETE are; POST/PATCH/PUT aren't). 429 is always retried. */
  idempotent?: boolean;
  signal?: AbortSignal;
}

/**
 * The shared HTTP execution engine every resource class holds: auth-header
 * injection, JSON (de)serialization, typed errors, timeouts, and retry/backoff
 * on 429/5xx. A client builds two of these — one per host.
 */
export class Transport {
  private readonly apiKey?: string;
  private readonly bearerToken?: string;
  private readonly baseUrl: string;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly headers: Record<string, string>;
  private readonly ua: string;
  private readonly logger?: Logger;
  private readonly fetchImpl: typeof fetch;

  constructor(opts: TransportOptions) {
    this.apiKey = opts.apiKey;
    this.bearerToken = opts.bearerToken;
    this.baseUrl = opts.baseUrl.replace(/\/+$/, "");
    this.timeoutMs = opts.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    this.maxRetries = opts.maxRetries ?? DEFAULT_MAX_RETRIES;
    this.headers = opts.headers ?? {};
    this.ua = opts.userAgent ? `${opts.userAgent} ${userAgent()}` : userAgent();
    this.logger = opts.logger;
    this.fetchImpl = opts.fetch ?? fetch;
  }

  getBaseUrl(): string {
    return this.baseUrl;
  }

  private authHeaders(): Record<string, string> {
    return this.bearerToken ? { authorization: `Bearer ${this.bearerToken}` } : { "x-qeet-api-key": this.apiKey ?? "" };
  }

  async request<T>(method: string, path: string, opts: RequestOptions = {}): Promise<T> {
    const url = buildUrl(this.baseUrl, path, opts.query);
    const { payload, contentType } = buildPayload(opts);
    const idempotent = opts.idempotent ?? false;

    for (let attempt = 0; ; attempt++) {
      const start = Date.now();
      const controller = new AbortController();
      const onAbort = () => controller.abort();
      opts.signal?.addEventListener("abort", onAbort, { once: true });
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);

      const headers: Record<string, string> = {
        ...this.headers,
        ...opts.extraHeaders,
        ...this.authHeaders(),
        accept: "application/json",
        "user-agent": this.ua,
      };
      if (contentType) headers["content-type"] = contentType;

      let res: Response;
      try {
        res = await rawFetch(url, { method, headers, body: payload, signal: controller.signal }, this.fetchImpl);
      } finally {
        clearTimeout(timer);
        opts.signal?.removeEventListener("abort", onAbort);
      }

      if (shouldRetry(res.status, idempotent) && attempt < this.maxRetries) {
        const wait = retryAfterMs(res.headers) || backoffMs(attempt);
        this.log(method, path, res.status, start, res.headers.get("x-request-id") ?? undefined);
        await sleep(wait, opts.signal);
        continue;
      }

      const requestId = res.headers.get("x-request-id") ?? undefined;
      const result = await this.readResponse<T>(res, opts.raw ?? false);
      this.log(method, path, res.status, start, requestId);
      return result;
    }
  }

  get<T>(path: string, opts: Omit<RequestOptions, "idempotent" | "body"> = {}): Promise<T> {
    return this.request<T>("GET", path, { ...opts, idempotent: true });
  }
  post<T>(path: string, body?: unknown, opts: Omit<RequestOptions, "body"> = {}): Promise<T> {
    return this.request<T>("POST", path, { ...opts, body });
  }
  put<T>(path: string, body?: unknown, opts: Omit<RequestOptions, "body"> = {}): Promise<T> {
    return this.request<T>("PUT", path, { ...opts, body });
  }
  patch<T>(path: string, body?: unknown, opts: Omit<RequestOptions, "body"> = {}): Promise<T> {
    return this.request<T>("PATCH", path, { ...opts, body });
  }
  delete<T = void>(path: string, opts: Omit<RequestOptions, "idempotent" | "body"> = {}): Promise<T> {
    return this.request<T>("DELETE", path, { ...opts, idempotent: true });
  }

  private async readResponse<T>(res: Response, raw: boolean): Promise<T> {
    if (res.status === 204) return undefined as T;
    const requestId = res.headers.get("x-request-id") ?? undefined;
    const buf = await res.arrayBuffer();
    const capped = buf.byteLength > MAX_RESPONSE_BYTES ? buf.slice(0, MAX_RESPONSE_BYTES) : buf;
    const text = Buffer.from(capped).toString("utf-8");

    if (res.status >= 300) {
      throw parseErrorBody(res.status, text, res);
    }
    if (raw) return text as T;
    if (!text) return undefined as T;
    try {
      return JSON.parse(text) as T;
    } catch (err) {
      throw new ApiError({
        status: res.status,
        code: "decode_error",
        message: `decode response (request ${requestId ?? "unknown"}): ${(err as Error).message}`,
        requestId,
      });
    }
  }

  private log(method: string, path: string, status: number, start: number, requestId?: string): void {
    this.logger?.logRequest({ method, path, status, durationMs: Date.now() - start, requestId });
  }
}

function buildPayload(opts: RequestOptions): { payload: string | Uint8Array | undefined; contentType: string | undefined } {
  if (opts.rawBody !== undefined) return { payload: opts.rawBody, contentType: opts.rawContentType };
  if (opts.body === undefined || opts.body === null) return { payload: undefined, contentType: undefined };
  return { payload: JSON.stringify(opts.body), contentType: "application/json" };
}
