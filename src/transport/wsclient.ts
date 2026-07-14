import { createHash, randomBytes } from "node:crypto";
import http from "node:http";
import https from "node:https";
import type { Socket } from "node:net";

import { ApiError } from "@/errors/index.js";

const WS_GUID = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11";

// opcodes
const OP_CONT = 0x0;
const OP_TEXT = 0x1;
const OP_BIN = 0x2;
const OP_CLOSE = 0x8;
const OP_PING = 0x9;
const OP_PONG = 0xa;

/**
 * Opens a WebSocket to `url` (http/https/ws/wss), sending `headers` on the upgrade
 * request (so the API key travels as a header — the standard WebSocket API can't
 * do this), and invokes `onMessage` for each text/binary message until the server
 * closes the stream or `signal` aborts. Zero third-party dependencies.
 */
export function tailStream(opts: {
  url: string;
  headers: Record<string, string>;
  onMessage: (data: string) => void | Promise<void>;
  signal?: AbortSignal;
}): Promise<void> {
  const { url, headers, onMessage, signal } = opts;
  const u = new URL(url);
  const secure = u.protocol === "https:" || u.protocol === "wss:";
  const mod = secure ? https : http;

  const key = randomBytes(16).toString("base64");
  const expectedAccept = createHash("sha1")
    .update(key + WS_GUID)
    .digest("base64");

  return new Promise<void>((resolve, reject) => {
    const req = mod.request(u, {
      method: "GET",
      headers: {
        ...headers,
        Connection: "Upgrade",
        Upgrade: "websocket",
        "Sec-WebSocket-Key": key,
        "Sec-WebSocket-Version": "13",
      },
    });

    let settled = false;
    const done = (err?: Error) => {
      if (settled) return;
      settled = true;
      if (err) reject(err);
      else resolve();
    };

    // Non-101 responses arrive as a normal response.
    req.on("response", (res) => {
      const chunks: Buffer[] = [];
      res.on("data", (c: Buffer) => chunks.push(c));
      res.on("end", () => {
        const body = Buffer.concat(chunks).toString("utf-8");
        done(new ApiError({ status: res.statusCode ?? 0, code: `http_${res.statusCode ?? 0}`, message: body || "tail upgrade failed" }));
      });
    });

    req.on("upgrade", (res, socket: Socket, head: Buffer) => {
      if (res.headers["sec-websocket-accept"] !== expectedAccept) {
        socket.destroy();
        done(new ApiError({ status: 0, code: "ws_handshake", message: "bad Sec-WebSocket-Accept" }));
        return;
      }

      if (signal) {
        if (signal.aborted) {
          socket.destroy();
          done();
          return;
        }
        signal.addEventListener("abort", () => socket.destroy(), { once: true });
      }

      let buf: Buffer = head && head.length ? Buffer.from(head) : Buffer.alloc(0);
      let msg: Buffer = Buffer.alloc(0);

      const writeFrame = (opcode: number, payload: Buffer) => {
        const mask = randomBytes(4);
        const n = payload.length;
        const header: number[] = [0x80 | opcode];
        if (n <= 125) header.push(0x80 | n);
        else if (n <= 0xffff) header.push(0x80 | 126, (n >> 8) & 0xff, n & 0xff);
        else header.push(0x80 | 127, 0, 0, 0, 0, (n >>> 24) & 0xff, (n >> 16) & 0xff, (n >> 8) & 0xff, n & 0xff);
        const masked = Buffer.alloc(n);
        for (let i = 0; i < n; i++) masked[i] = payload[i]! ^ mask[i % 4]!;
        socket.write(Buffer.concat([Buffer.from(header), mask, masked]));
      };

      const processQueue: Promise<void> = Promise.resolve();
      let queue = processQueue;

      const parseBuffered = () => {
        // Parse as many complete frames as are buffered.
        for (;;) {
          if (buf.length < 2) return;
          const b0 = buf[0]!;
          const b1 = buf[1]!;
          const fin = (b0 & 0x80) !== 0;
          const opcode = b0 & 0x0f;
          const masked = (b1 & 0x80) !== 0;
          let len = b1 & 0x7f;
          let offset = 2;
          if (len === 126) {
            if (buf.length < offset + 2) return;
            len = buf.readUInt16BE(offset);
            offset += 2;
          } else if (len === 127) {
            if (buf.length < offset + 8) return;
            len = Number(buf.readBigUInt64BE(offset));
            offset += 8;
          }
          let maskKey: Buffer | undefined;
          if (masked) {
            if (buf.length < offset + 4) return;
            maskKey = buf.subarray(offset, offset + 4);
            offset += 4;
          }
          if (buf.length < offset + len) return;
          let payload = buf.subarray(offset, offset + len);
          if (maskKey) {
            const unmasked = Buffer.alloc(len);
            for (let i = 0; i < len; i++) unmasked[i] = payload[i]! ^ maskKey[i % 4]!;
            payload = unmasked;
          }
          buf = buf.subarray(offset + len);

          if (opcode === OP_PING) {
            writeFrame(OP_PONG, Buffer.from(payload));
            continue;
          }
          if (opcode === OP_PONG) continue;
          if (opcode === OP_CLOSE) {
            writeFrame(OP_CLOSE, Buffer.alloc(0));
            socket.end();
            // Resolve only after any queued onMessage handlers have drained.
            void queue.then(() => done());
            return;
          }
          if (opcode === OP_TEXT || opcode === OP_BIN || opcode === OP_CONT) {
            msg = msg.length ? Buffer.concat([msg, payload]) : Buffer.from(payload);
            if (fin) {
              const text = msg.toString("utf-8");
              msg = Buffer.alloc(0);
              // Serialize onMessage calls so async handlers don't interleave.
              queue = queue.then(() => onMessage(text)).catch((err) => {
                socket.destroy();
                done(err instanceof Error ? err : new Error(String(err)));
              });
            }
          }
        }
      };

      const onData = (chunk: Buffer) => {
        buf = buf.length ? Buffer.concat([buf, chunk]) : chunk;
        parseBuffered();
      };
      socket.on("data", onData);
      socket.on("close", () => void queue.then(() => done()));
      socket.on("error", (err) => done(err));
      // Frames may already be buffered in `head` (delivered with the upgrade).
      if (buf.length) parseBuffered();
    });

    req.on("error", (err) => done(err));
    req.end();
  });
}
