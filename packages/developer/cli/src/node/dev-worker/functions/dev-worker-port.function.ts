/**
 * Stackra file contract:
 * Purpose: `devWorkerPort(root, member)`, the port a local Workers dev run serves a service on, from the dev facts
 *          `stackra dev` wrote (`.stackra/dev/ports.json`, lane shift applied): the member's own dev port when its
 *          runway gives one, else the gateway port (`environments.dev.infra.gateway.port`, where the self-hosted
 *          runtime would serve every service), else `DEV_WORKER_DEFAULTS.port`. The surfaces and apps that call the
 *          local services then reach the Worker where they reached the runtime.
 * Boundary: reads one file; a missing or broken file gives the default (`stackra dev` checked it before writing).
 * Runtime: node
 * Governing contract: ADR 0296 (decision 1: the dev facts); ADR 0542 (decision 1); STA-3294 (Q10).
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { DEV_WORKER_DEFAULTS } from "#node/dev-worker/constants/dev-worker-defaults.constant";

/** Where `stackra dev` writes the dev facts under the workspace root (Runway's `DEV_FACTS_PATH`, ADR 0296). */
const DEV_FACTS_FILE = join(".stackra", "dev", "ports.json");

/** A TCP port number, or undefined. */
const portOf = (value: unknown): number | undefined =>
  typeof value === "number" && Number.isInteger(value) && value > 0 && value < 65_536
    ? value
    : undefined;

/**
 * The dev port of the Workers service `member`.
 *
 * @param root - the workspace root.
 * @param member - the service's key (its dev facts and `targets.cloudflare-workers` key).
 * @example
 * devWorkerPort("/work/acme", "example"); // 4000, or 4100 in lane 1 with portStep 100
 */
export function devWorkerPort(root: string, member: string): number {
  const file = join(root, DEV_FACTS_FILE);
  if (!existsSync(file)) return DEV_WORKER_DEFAULTS.port;
  try {
    const facts = JSON.parse(readFileSync(file, "utf8")) as {
      members?: Record<string, { port?: unknown } | undefined>;
      infra?: { gateway?: { port?: unknown } };
    };
    return (
      portOf(facts.members?.[member]?.port) ??
      portOf(facts.infra?.gateway?.port) ??
      DEV_WORKER_DEFAULTS.port
    );
  } catch {
    return DEV_WORKER_DEFAULTS.port;
  }
}
