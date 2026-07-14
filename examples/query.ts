// Query the Qeet Logs query API.
//   QEET_LOGS_API_KEY=ql_… pnpm tsx examples/query.ts
import { QeetLogs, type LogEntry } from "@qeet-logs/node";

const client = new QeetLogs({
  apiKey: process.env.QEET_LOGS_API_KEY,
  baseUrl: process.env.QEET_LOGS_API_URL,
});

const res = await client.query.query({
  q: `SELECT id, timestamp, service, level, message FROM logs WHERE level="error" LIMIT 20`,
});
console.log("columns:", res.columns, "count:", res.count);

for (const row of res.rows as unknown as LogEntry[]) {
  console.log(row.timestamp, row.level, row.service, row.message);
}
