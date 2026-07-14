// Ship logs to the Qeet Logs ingest gateway.
//   QEET_LOGS_API_KEY=ql_… pnpm tsx examples/ingest.ts
import { QeetLogs } from "@qeet-logs/node";

const client = new QeetLogs({
  apiKey: process.env.QEET_LOGS_API_KEY,
  ingestBaseUrl: process.env.QEET_LOGS_INGEST_URL,
});

const single = await client.ingest.log({
  service: "payments",
  level: "error",
  message: "stripe webhook signature mismatch",
  environment: "production",
  request_id: "req_xyz",
});
console.log("single:", single);

const batch = await client.ingest.batch([
  { service: "api", level: "info", message: "request processed" },
  { service: "api", level: "warn", message: "slow query", duration_ms: 850 },
]);
console.log("batch:", batch);
