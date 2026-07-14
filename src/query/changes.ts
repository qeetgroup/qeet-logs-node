import type { QueryParams as WireQuery } from "@/transport/fetch.js";
import type { Transport } from "@/transport/http.js";

export interface ChangeEvent {
  id?: string;
  kind: "deploy" | "flag" | "config" | "rollback";
  service: string;
  environment?: string;
  git_sha?: string;
  deploy_id?: string;
  pr_number?: string;
  flag_key?: string;
  config_diff?: string;
  author?: string;
  metadata?: Record<string, unknown>;
  timestamp?: string;
}

export interface ChangeCreated {
  id: string;
  kind: string;
  timestamp: string;
}

export interface ListChangesParams {
  service?: string;
  kind?: "deploy" | "flag" | "config" | "rollback";
  since?: string | Date;
  limit?: number;
}

/** Records and lists deploy/flag/config/rollback events. */
export class ChangesService {
  constructor(private readonly t: Transport) {}

  /** Records a change event (POST /v1/changes; scope logs:ingest). */
  create(event: ChangeEvent): Promise<ChangeCreated> {
    return this.t.post<ChangeCreated>("/v1/changes", event);
  }

  /** Lists change events (GET /v1/changes; scope logs:read). */
  async list(params: ListChangesParams = {}): Promise<ChangeEvent[]> {
    const query: WireQuery = {
      service: params.service,
      kind: params.kind,
      since: params.since instanceof Date ? params.since.toISOString() : params.since,
      limit: params.limit,
    };
    const res = await this.t.get<{ count: number; events: ChangeEvent[] }>("/v1/changes", { query });
    return res.events ?? [];
  }
}
