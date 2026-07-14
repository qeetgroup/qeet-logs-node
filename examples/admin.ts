// Create an API key, list keys, then revoke it (needs a logs:admin key).
//   QEET_LOGS_API_KEY=ql_admin_… pnpm tsx examples/admin.ts
import { QeetLogs } from "@qeet-logs/node";

const client = new QeetLogs({
  apiKey: process.env.QEET_LOGS_API_KEY,
  baseUrl: process.env.QEET_LOGS_API_URL,
});

const created = await client.apiKeys.create({ name: "ci-ingest", scopes: ["logs:ingest"] });
console.log("created", created.id, "— store this once:", created.key);

const keys = await client.apiKeys.list();
console.log(`tenant has ${keys.length} key(s)`);

await client.apiKeys.revoke(created.id);
console.log("revoked", created.id);
