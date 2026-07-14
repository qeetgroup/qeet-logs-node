import process from "node:process";
import type { LogRecord } from "./ingest.js";

/** The subset of LogRecord fields that can be auto-detected from the environment. */
export type EnrichmentDefaults = Partial<
  Pick<
    LogRecord,
    | "service"
    | "environment"
    | "git_sha"
    | "deploy_id"
    | "pr_number"
    | "k8s_namespace"
    | "k8s_pod"
    | "k8s_node"
  >
>;

/**
 * Reads well-known environment variables into a defaults object stamped onto
 * every event a {@link BufferedIngester} sends (unless the event already sets
 * that field). This is the zero-config enrichment promise (PRD Module 04.3):
 * service, environment, deploy, and Kubernetes metadata are picked up from the
 * runtime with no wiring. The first set variable in each group wins.
 */
export function detectDefaults(env: NodeJS.ProcessEnv = process.env): EnrichmentDefaults {
  const first = (...keys: string[]): string | undefined => {
    for (const k of keys) {
      const v = env[k];
      if (v) return v;
    }
    return undefined;
  };
  const d: EnrichmentDefaults = {};
  const set = (key: keyof EnrichmentDefaults, val: string | undefined): void => {
    if (val) d[key] = val;
  };
  set("service", first("QEET_LOGS_SERVICE", "OTEL_SERVICE_NAME", "SERVICE_NAME"));
  set("environment", first("QEET_LOGS_ENV", "ENVIRONMENT", "DEPLOY_ENV", "NODE_ENV"));
  set("git_sha", first("GIT_SHA", "GIT_COMMIT", "VERCEL_GIT_COMMIT_SHA", "SOURCE_VERSION"));
  set("deploy_id", first("DEPLOY_ID", "VERCEL_DEPLOYMENT_ID", "RENDER_SERVICE_ID"));
  set("pr_number", first("PR_NUMBER", "VERCEL_GIT_PULL_REQUEST_ID"));
  set("k8s_namespace", first("K8S_NAMESPACE", "POD_NAMESPACE"));
  set("k8s_pod", first("K8S_POD", "POD_NAME", "HOSTNAME"));
  set("k8s_node", first("K8S_NODE", "NODE_NAME"));
  return d;
}
