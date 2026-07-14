# Changelog

All notable changes to this project are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/); this project uses
[Semantic Versioning](https://semver.org/spec/v2.0.0.html) (pre-1.0: minor
versions may include breaking changes).

## [Unreleased]

### Added

- **Zero-config buffered ingest** (`client.buffered(opts)` → `BufferedIngester`):
  non-blocking `log`/`enqueue` (drop-on-saturation, never stalls the caller), a
  background timer that batches to `/v1/ingest/batch` on a size or interval
  trigger, and `flush`/`close` for graceful drain.
- **Environment auto-enrichment** (`detectDefaults`): `service`, `environment`,
  `git_sha`, `deploy_id`, `pr_number`, and `k8s_*` are detected from well-known
  env vars and stamped on every buffered event unless set explicitly.
- **Crash auto-capture** (`BufferedIngester.installErrorHandlers(service)`):
  captures `uncaughtException` (logged `fatal`, flushed, then exit non-zero) and
  `unhandledRejection` (logged `error`).

## [0.1.0]

Initial release. Server-side Node.js/TypeScript SDK for Qeet Logs.

### Added

- `QeetLogs` client talking to both hosts — the ingest gateway (write) and the
  query/admin API (read/manage) — via `baseUrl` and `ingestBaseUrl`.
- Auth via `X-Qeet-Api-Key` (`apiKey`) or a Qeet ID Bearer JWT (`bearerToken`).
- **Ingest**: `log`, `batch` (NDJSON), `gelf`, `syslog`, `metric`, `trace`,
  `otlpLogs/otlpMetrics/otlpTraces`, `promWrite`.
- **Query**: LogQL++ `query` (columns/count/rows), `csv`, `ndjson`, `nl`, `authEvents`.
- **Tail**: live-tail over a WebSocket — zero third-party dependencies (built on
  `node:http`/`node:https` so the API key travels as a header).
- **Investigation**: `topology`, `timeline`, `incidents`, `rca`, `overlays`.
- **PromQL**: `instantQuery`, `rangeQuery`. **Changes**: `create`, `list`.
- **Administration**: API keys, alert rules, retention, transform, dashboards
  (incl. share), saved searches, DLQ, quota, erasure, audit. **Shared** dashboards.
- `ApiError` (with `isUnauthorized/isForbidden/isNotFound/isRateLimited`) and
  automatic retry/backoff on 429/5xx (idempotent methods), honouring `Retry-After`.
- Dual ESM + CJS build with type declarations.
