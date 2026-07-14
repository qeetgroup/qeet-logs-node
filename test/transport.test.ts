import { describe, expect, it } from "vitest";
import { ApiError, QeetLogs } from "@/index.js";

interface Capture {
  url?: string;
  init?: RequestInit;
}

function mkClient(status: number, body: string, extra: { bearerToken?: string } = {}) {
  const cap: Capture = {};
  const fetchImpl = (async (url: string | URL | Request, init?: RequestInit) => {
    cap.url = String(url);
    cap.init = init;
    return new Response(body, { status, headers: { "x-request-id": "req_test" } });
  }) as unknown as typeof fetch;
  const client = new QeetLogs({
    apiKey: extra.bearerToken ? undefined : "ql_test",
    bearerToken: extra.bearerToken,
    baseUrl: "http://api.test",
    ingestBaseUrl: "http://ingest.test",
    fetch: fetchImpl,
  });
  return { client, cap };
}

function headers(cap: Capture): Record<string, string> {
  return (cap.init?.headers ?? {}) as Record<string, string>;
}

describe("host routing + auth", () => {
  it("sends ingest to the ingest host as a flat object with `message`", async () => {
    const { client, cap } = mkClient(202, `{"accepted":1,"dropped":0,"errors":0}`);
    const res = await client.ingest.log({ service: "payments", level: "error", message: "boom", amount: 42 });
    expect(res.accepted).toBe(1);
    expect(cap.url).toBe("http://ingest.test/v1/ingest");
    expect(headers(cap)["x-qeet-api-key"]).toBe("ql_test");
    const sent = JSON.parse(String(cap.init?.body));
    expect(sent.message).toBe("boom");
    expect(sent.service).toBe("payments");
    expect(sent.amount).toBe(42); // flattened extra field, not nested
    expect(sent.attributes).toBeUndefined();
  });

  it("sends batch as NDJSON to the ingest host", async () => {
    const { client, cap } = mkClient(202, `{"accepted":2}`);
    await client.ingest.batch([
      { service: "a", message: "one" },
      { service: "b", message: "two" },
    ]);
    expect(cap.url).toBe("http://ingest.test/v1/ingest/batch");
    expect(headers(cap)["content-type"]).toBe("application/x-ndjson");
    expect(String(cap.init?.body).trim().split("\n")).toHaveLength(2);
  });

  it("sends query to the api host and decodes columns/count/rows", async () => {
    const { client, cap } = mkClient(200, `{"columns":["service"],"count":1,"rows":[{"service":"api"}]}`);
    const res = await client.query.query({ q: "SELECT service FROM logs", limit: 10 });
    expect(cap.url).toBe("http://api.test/v1/query?q=SELECT+service+FROM+logs&limit=10");
    expect(res.count).toBe(1);
    expect(res.rows[0]?.service).toBe("api");
  });

  it("returns raw CSV text", async () => {
    const { client, cap } = mkClient(200, "service\napi\n");
    const csv = await client.query.csv({ q: "SELECT * FROM logs" });
    expect(csv).toBe("service\napi\n");
    expect(cap.url).toContain("format=csv");
  });

  it("uses a bearer token when configured", async () => {
    const { client, cap } = mkClient(200, `{}`, { bearerToken: "jwt.abc" });
    await client.query.query({ q: "x" });
    expect(headers(cap)["authorization"]).toBe("Bearer jwt.abc");
    expect(headers(cap)["x-qeet-api-key"]).toBeUndefined();
  });
});

describe("error envelopes", () => {
  it("parses the string form and sets predicates", async () => {
    const { client } = mkClient(404, `{"error":"dashboard not found"}`);
    await expect(client.dashboards.get("abc")).rejects.toMatchObject({
      status: 404,
      message: "dashboard not found",
    });
    try {
      await client.dashboards.get("abc");
    } catch (err) {
      expect(err).toBeInstanceOf(ApiError);
      expect((err as ApiError).isNotFound()).toBe(true);
      expect((err as ApiError).requestId).toBe("req_test");
    }
  });

  it("parses the nested object form", async () => {
    const { client } = mkClient(401, `{"error":{"code":"unauthorized","message":"bad key"}}`);
    try {
      await client.query.query({ q: "x" });
      expect.unreachable();
    } catch (err) {
      const e = err as ApiError;
      expect(e.isUnauthorized()).toBe(true);
      expect(e.code).toBe("unauthorized");
      expect(e.message).toBe("bad key");
    }
  });
});

describe("admin", () => {
  it("unwraps the api-keys list envelope", async () => {
    const { client, cap } = mkClient(200, `{"keys":[{"id":"1","name":"ci","scopes":["logs:ingest"]}]}`);
    const keys = await client.apiKeys.list();
    expect(cap.url).toBe("http://api.test/v1/admin/api-keys");
    expect(keys).toHaveLength(1);
    expect(keys[0]?.name).toBe("ci");
  });

  it("shares a dashboard", async () => {
    const { client, cap } = mkClient(200, `{"token":"tok","path":"/shared/dashboards/tok"}`);
    const res = await client.dashboards.share("d1");
    expect(cap.url).toBe("http://api.test/v1/admin/dashboards/d1/share");
    expect(res.token).toBe("tok");
  });
});
