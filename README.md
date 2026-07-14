# @qeet-logs/node

The official server-side **Node.js / TypeScript SDK for Qeet Logs** — ship logs,
metrics, and traces; run LogQL++ queries and live-tail results; and manage tenant
resources (API keys, alert rules, retention, dashboards, erasure, and more).

- **Zero third-party runtime dependencies** — the Node runtime only, including the
  live-tail WebSocket (built on `node:http`/`node:https`).
- Talks to both Qeet Logs hosts: the **ingest gateway** (write) and the
  **query/admin API** (read/manage).
- Fully typed, dual **ESM + CJS**, typed errors, automatic retries.

```bash
npm install @qeet-logs/node
# or: pnpm add @qeet-logs/node
```

Requires Node 18.17+.

## Quick start

```ts
import { QeetLogs } from "@qeet-logs/node";

const client = new QeetLogs({ apiKey: process.env.QEET_LOGS_API_KEY });

// Ship a log to the ingest gateway.
await client.ingest.log({
  service: "payments",
  level: "error",
  message: "stripe webhook signature mismatch",
  request_id: "req_xyz", // extra fields are flattened onto the record
});

// Query stored logs.
const res = await client.query.query({
  q: `SELECT service, count() FROM logs WHERE level="error" GROUP BY service`,
});
console.log(res.columns, res.count, res.rows);
```

## Configuration

```ts
new QeetLogs({
  apiKey: "ql_…",           // X-Qeet-Api-Key (required for ingest)
  bearerToken: "…",          // OR a Qeet ID OIDC JWT (query/admin only)
  baseUrl: "http://localhost:8100",        // query/admin host
  ingestBaseUrl: "http://localhost:8101",  // ingest gateway host
  timeoutMs: 30_000,         // per-request (does not bound live tail)
  maxRetries: 2,             // 429/5xx on idempotent requests
  headers: { "x-trace": "…" },
  userAgent: "myapp/1.2.0",
  logger: { logRequest: (e) => console.log(e) },
  // fetch: customFetch,     // override for tests/proxying
});
```

Defaults: `https://api.logs.qeet.in` (query/admin) and `https://ingest.logs.qeet.in`
(ingest).

## Ingesting

```ts
await client.ingest.log({ service: "api", message: "ok" });
await client.ingest.batch([{ service: "api", message: "a" }, { service: "api", message: "b" }]); // NDJSON
await client.ingest.metric({ metric_name: "http_requests_total", service: "api", value: 1 });
await client.ingest.trace({ trace_id, span_id, service: "api", name: "GET /x", start_time_unix_nano, end_time_unix_nano });
// also: gelf(), syslog(), otlpLogs/otlpMetrics/otlpTraces(), promWrite()
```

Recognised `LogRecord` fields become typed columns; any extra fields are flattened
onto the record (stored in the `body` column). Each call resolves with
`{ accepted, dropped, errors }`.

### Zero-config buffered ingest

`client.ingest.*` sends immediately. For application logging, use a buffered
ingester instead: `log`/`enqueue` never block, events are batched to
`/v1/ingest/batch` on a size or interval trigger, and every event is enriched from
the environment (`service`, `environment`, `git_sha`, `deploy_id`, `k8s_*`, …).
Call `close()` on shutdown to flush.

```ts
const logs = client.buffered(); // defaults: batch 100, flush every 2s
logs.installErrorHandlers("payments"); // capture uncaughtException / unhandledRejection
logs.log("payments", "charge failed", { level: "error", route: "/charge" });
// on graceful shutdown:
await logs.close();
```

## Querying & live tail

```ts
const res = await client.query.query({ q: `SELECT * FROM logs WHERE level="error" LIMIT 100` });
const csv = await client.query.csv({ q: `SELECT * FROM logs` });   // raw string
const nl = await client.query.nl("payment errors in the last hour"); // { loqlpp, explanation }

// PromQL (Prometheus-compatible):
await client.promql.instantQuery({ query: "rate(http_requests_total[5m])" });

// Live tail over a WebSocket — streams until the server closes or you abort:
const ac = new AbortController();
await client.tail.tail(`TAIL FROM logs WHERE level="error"`, (rec) => {
  console.log(rec.service, rec.message);
}, { signal: ac.signal });
```

`QueryResult` is `{ columns, count, rows }` — `rows` is `Record<string, unknown>[]`
because a query may select arbitrary columns/aggregates.

## Investigation & administration

- `client.investigation` — `topology`, `timeline`, `incidents`, `rca`, `overlays`.
- `client.changes` — `create`, `list`.
- `client.apiKeys`, `alertRules`, `retention`, `transform`, `dashboards` (incl.
  `share`), `savedSearches`, `dlq`, `quota`, `erasure`, `audit`.
- `client.shared.getDashboard(token)` — public shared-dashboard read.

## Errors

```ts
import { ApiError } from "@qeet-logs/node";

try {
  await client.query.query({ q: "…" });
} catch (err) {
  if (err instanceof ApiError) {
    if (err.isUnauthorized()) { /* 401 */ }
    else if (err.isForbidden()) { /* 403 — missing scope */ }
    else if (err.isRateLimited()) { /* 429 — err.retryAfterSeconds */ }
  }
}
```

Every method rejects with an `ApiError` on failure. `429` is always retried;
`5xx` is retried only for idempotent methods, honouring `Retry-After`.

## Versioning

Semantic Versioning. Pre-1.0, minor releases may include breaking changes — pin a
version and read [CHANGELOG.md](CHANGELOG.md).

## License

MIT — see [LICENSE](LICENSE).
