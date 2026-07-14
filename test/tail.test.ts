import { createHash } from "node:crypto";
import net from "node:net";
import { afterEach, describe, expect, it } from "vitest";
import { ApiError, QeetLogs } from "@/index.js";

const WS_GUID = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11";

let server: net.Server | undefined;
afterEach(() => server?.close());

/** One-shot raw WebSocket server: handshake, write text frames, then close. */
function rawTailServer(frames: string[]): Promise<string> {
  return new Promise((resolve) => {
    server = net.createServer((socket) => {
      let buf = "";
      const onData = (chunk: Buffer) => {
        buf += chunk.toString("utf-8");
        const idx = buf.indexOf("\r\n\r\n");
        if (idx === -1) return;
        socket.off("data", onData);
        const key = /sec-websocket-key:\s*(.+)\r\n/i.exec(buf)?.[1]?.trim() ?? "";
        const accept = createHash("sha1")
          .update(key + WS_GUID)
          .digest("base64");
        socket.write(
          `HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${accept}\r\n\r\n`,
        );
        for (const f of frames) socket.write(textFrame(f));
        socket.write(Buffer.from([0x88, 0x00])); // close
      };
      socket.on("data", onData);
    });
    server.listen(0, "127.0.0.1", () => {
      const addr = server!.address() as net.AddressInfo;
      resolve(`http://127.0.0.1:${addr.port}`);
    });
  });
}

function textFrame(s: string): Buffer {
  const payload = Buffer.from(s, "utf-8");
  const n = payload.length;
  const header = n <= 125 ? Buffer.from([0x81, n]) : Buffer.from([0x81, 126, (n >> 8) & 0xff, n & 0xff]);
  return Buffer.concat([header, payload]);
}

describe("tail", () => {
  it("rejects a non-TAIL query before connecting", async () => {
    const client = new QeetLogs({ apiKey: "k", baseUrl: "http://127.0.0.1:1" });
    await expect(client.tail.tail("SELECT * FROM logs", () => {})).rejects.toBeInstanceOf(ApiError);
  });

  it("streams records until the server closes", async () => {
    const base = await rawTailServer([`{"service":"api","message":"boom"}`, `{"service":"api","message":"boom2"}`]);
    const client = new QeetLogs({ apiKey: "k", baseUrl: base });

    const got: string[] = [];
    await client.tail.tail(`TAIL FROM logs WHERE level="error"`, (rec) => {
      got.push(String(rec.message));
    });
    expect(got).toEqual(["boom", "boom2"]);
  });
});
