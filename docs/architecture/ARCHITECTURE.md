# Architecture

The Qeet Logs Node SDK is a thin, typed layer over the Qeet Logs HTTP API with
**zero third-party runtime dependencies** — the Node runtime `fetch` for HTTP and
`node:http`/`node:https`/`node:crypto` for the live-tail WebSocket.

## Shape

```
QeetLogs
├── api transport     → api.logs.qeet.in     (query, investigation, admin, shared)
└── ingest transport  → ingest.logs.qeet.in  (ingest service only)
```

The constructor builds two `Transport` instances from one config — one per host —
and hands each service the transport for its host. Every resource is a property on
the instance; the banners (Ingest / Query / Investigation / Administration) group
them for documentation only. Each service class holds a `Transport` and maps
methods 1:1 to endpoints.

## Design decisions

- **Two base URLs.** Ingest is a separate gateway host from the query/admin API;
  the SDK models this with two transports. `ingestBaseUrl` overrides the gateway
  independently of `baseUrl`.
- **Auth: API key by default, JWT optional.** `X-Qeet-Api-Key` is primary and the
  only credential the ingest gateway accepts; `bearerToken` switches to
  `Authorization: Bearer` for query/admin.
- **Errors throw.** Methods return `Promise<T>` and reject with `ApiError`. Qeet
  Logs emits `{"error":"<message>"}`; the parser also tolerates the nested
  `{"error":{"code","message"}}` form and non-JSON bodies.
- **Retries.** 429 is always retried; a 5xx only for idempotent methods.
  `Retry-After` honoured, else exponential backoff with jitter.
- **Rows are generic.** `QueryResult.rows` is `Record<string, unknown>[]` since a
  LogQL++ query may select arbitrary columns/aggregates.
- **Zero-dependency WebSocket tail.** The standard `WebSocket` API can't set custom
  headers, so `src/transport/wsclient.ts` does the upgrade over `node:http(s)` (to
  send `X-Qeet-Api-Key`) and parses frames by hand — no `ws` dependency.
- **Path alias.** Source uses the `@/*` → `src/*` alias for cross-directory imports
  (resolved by tsup/esbuild at build time and inlined into the bundle; the alias
  never appears in `dist`).
