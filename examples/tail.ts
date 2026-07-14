// Live-tail error logs over a WebSocket until Ctrl-C.
//   QEET_LOGS_API_KEY=ql_… pnpm tsx examples/tail.ts
import { QeetLogs } from "@qeet-logs/node";

const client = new QeetLogs({
  apiKey: process.env.QEET_LOGS_API_KEY,
  baseUrl: process.env.QEET_LOGS_API_URL,
});

const ac = new AbortController();
process.on("SIGINT", () => ac.abort());

console.log("tailing error logs — Ctrl-C to stop");
await client.tail.tail(
  `TAIL FROM logs WHERE level="error"`,
  (rec) => console.log(`[${rec.service}] ${rec.level}: ${rec.message}`),
  { signal: ac.signal },
);
