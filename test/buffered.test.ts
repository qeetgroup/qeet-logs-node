import { afterEach, describe, expect, it, vi } from "vitest";
import { QeetLogs } from "@/index.js";

/** Build a client whose fetch records every request body it receives. */
function recordingClient(opts: { hang?: boolean } = {}) {
  const bodies: string[] = [];
  const paths: string[] = [];
  const contentTypes: string[] = [];
  const fetchImpl = (async (url: string | URL | Request, init?: RequestInit) => {
    paths.push(new URL(String(url)).pathname);
    contentTypes.push(((init?.headers ?? {}) as Record<string, string>)["content-type"] ?? "");
    bodies.push(String(init?.body ?? ""));
    if (opts.hang) return new Promise<Response>(() => {}); // never resolves
    return new Response(`{"accepted":1,"dropped":0,"errors":0}`, { status: 202 });
  }) as unknown as typeof fetch;

  const client = new QeetLogs({
    apiKey: "ql_test",
    baseUrl: "http://api.test",
    ingestBaseUrl: "http://ingest.test",
    fetch: fetchImpl,
  });
  return { client, bodies, paths, contentTypes };
}

afterEach(() => vi.unstubAllEnvs());

describe("BufferedIngester", () => {
  it("buffers log() and flushes as NDJSON to the batch endpoint", async () => {
    const { client, bodies, paths, contentTypes } = recordingClient();
    const buf = client.buffered({ batchSize: 10, flushIntervalMs: 0, autoEnrich: false });
    for (let i = 0; i < 25; i++) buf.log("api", "event", { i });
    await buf.close();

    const totalLines = bodies.reduce((n, b) => n + b.trim().split("\n").length, 0);
    expect(totalLines).toBe(25);
    expect(paths.every((p) => p === "/v1/ingest/batch")).toBe(true);
    expect(contentTypes.every((c) => c === "application/x-ndjson")).toBe(true);
    const first = JSON.parse(bodies[0]!.trim().split("\n")[0]!);
    expect(first.message).toBe("event");
    expect(first.service).toBe("api");
    expect(first.body).toBeUndefined(); // gateway expects `message`, not `body`
    expect(first.attributes).toBeUndefined(); // fields are top-level
  });

  it("stamps auto-detected environment defaults", async () => {
    vi.stubEnv("QEET_LOGS_SERVICE", "checkout");
    vi.stubEnv("GIT_SHA", "deadbeef");
    const { client, bodies } = recordingClient();
    const buf = client.buffered({ flushIntervalMs: 0 });
    buf.enqueue({ service: "", message: "no service set" }); // empty service falls back to env
    await buf.close();
    const rec = JSON.parse(bodies[0]!.trim().split("\n")[0]!);
    expect(rec.service).toBe("checkout");
    expect(rec.git_sha).toBe("deadbeef");
  });

  it("never blocks the caller and drops when saturated", async () => {
    const { client } = recordingClient({ hang: true });
    let dropped = 0;
    const buf = client.buffered({
      batchSize: 2,
      maxQueue: 8,
      flushIntervalMs: 0,
      autoEnrich: false,
      onError: (e) => {
        if (String((e as Error).message).includes("queue full")) dropped++;
      },
    });
    const t0 = Date.now();
    for (let i = 0; i < 1000; i++) buf.log("api", "x");
    expect(Date.now() - t0).toBeLessThan(500);
    expect(dropped).toBeGreaterThan(0);
  });
});
