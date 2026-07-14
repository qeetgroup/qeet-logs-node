import type { Logger } from "@/types/common.js";

/**
 * Configures the client. `apiKey` is required for ingest and is the primary
 * credential for query/admin; alternatively set `bearerToken` to authenticate
 * query/admin calls with a Qeet ID OIDC JWT (the ingest gateway accepts API keys
 * only).
 */
export interface QeetLogsConfig {
  /** Tenant API key, sent as the `X-Qeet-Api-Key` header. */
  apiKey?: string;
  /** Qeet ID OIDC access token, sent as `Authorization: Bearer` instead of the API key. */
  bearerToken?: string;
  /** Query/admin API host. Default `https://api.logs.qeet.in`. */
  baseUrl?: string;
  /** Ingest gateway host. Default `https://ingest.logs.qeet.in`. */
  ingestBaseUrl?: string;
  /** Per-request timeout in ms (default 30000). Does not bound the live-tail stream. */
  timeoutMs?: number;
  /** Retry budget for 429/5xx on idempotent requests (default 2). */
  maxRetries?: number;
  /** Extra headers on every request (reserved auth/accept/content-type/user-agent can't be overridden). */
  headers?: Record<string, string>;
  /** Prepended to the SDK's own User-Agent. */
  userAgent?: string;
  /** Per-request observability hook. */
  logger?: Logger;
  /** Override the fetch implementation (mainly for tests). */
  fetch?: typeof fetch;
}

/** Resolves the auth header map used for both HTTP requests and the tail upgrade. */
export function authHeaders(config: QeetLogsConfig): Record<string, string> {
  return config.bearerToken ? { authorization: `Bearer ${config.bearerToken}` } : { "x-qeet-api-key": config.apiKey ?? "" };
}
