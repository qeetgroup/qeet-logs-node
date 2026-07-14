import { ApiError } from "@/errors/index.js";
import { retryAfterMs } from "./retry.js";

/**
 * Maps a non-2xx response body to an `ApiError`. Qeet Logs handlers emit
 * `{"error":"<message>"}` (a plain string); this also tolerates the nested
 * `{"error":{"code","message"}}` form and non-JSON bodies (a proxy's HTML page).
 */
export function parseErrorBody(status: number, body: string, res: Response): ApiError {
  let code = "";
  let message = "";
  try {
    const env = JSON.parse(body) as { error?: unknown };
    if (typeof env.error === "string") {
      message = env.error;
    } else if (env.error && typeof env.error === "object") {
      const e = env.error as { code?: string; message?: string };
      code = e.code ?? "";
      message = e.message ?? "";
    }
  } catch {
    // non-JSON body — fall through to generic mapping
  }
  if (!code) code = `http_${status}`;
  if (!message) message = `request failed with status ${status}`;

  const requestId = res.headers.get("x-request-id") ?? undefined;
  const retryAfter = retryAfterMs(res.headers);
  return new ApiError({
    status,
    code,
    message,
    requestId,
    retryAfterSeconds: retryAfter > 0 ? Math.round(retryAfter / 1000) : undefined,
  });
}
