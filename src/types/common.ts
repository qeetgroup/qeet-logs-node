/** A per-request observability hook. Nil/undefined is a no-op. */
export interface Logger {
  logRequest(entry: { method: string; path: string; status: number; durationMs: number; requestId?: string }): void;
}
