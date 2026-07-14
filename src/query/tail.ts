import { ApiError } from "@/errors/index.js";
import { tailStream } from "@/transport/wsclient.js";

export interface TailOptions {
  /** Abort to stop tailing (resolves normally). */
  signal?: AbortSignal;
}

/**
 * Streams matching log records in real time over a WebSocket (GET /v1/query/tail).
 * Requires the logs:read (or logs:query) scope. The API key travels as a header on
 * the upgrade request.
 */
export class TailService {
  constructor(
    private readonly baseUrl: string,
    private readonly headers: Record<string, string>,
  ) {}

  /**
   * Opens the live-tail WebSocket for a `TAIL FROM logs [WHERE …]` statement and
   * invokes `onRecord` for every matching record (parsed JSON) until the server
   * closes the stream or `opts.signal` aborts. `onRecord` may return/throw to stop.
   */
  async tail(tailQuery: string, onRecord: (record: Record<string, unknown>) => void | Promise<void>, opts: TailOptions = {}): Promise<void> {
    if (!tailQuery.trim().toUpperCase().startsWith("TAIL")) {
      throw new ApiError({ status: 0, code: "invalid_query", message: 'tail requires a "TAIL FROM logs [WHERE …]" statement' });
    }
    const url = `${this.baseUrl}/v1/query/tail?q=${encodeURIComponent(tailQuery)}`;
    await tailStream({
      url,
      headers: this.headers,
      signal: opts.signal,
      onMessage: async (data) => {
        let record: Record<string, unknown>;
        try {
          record = JSON.parse(data) as Record<string, unknown>;
        } catch {
          return; // skip malformed frames
        }
        await onRecord(record);
      },
    });
  }
}
