/**
 * Stackra file contract:
 * Purpose: `devWorkerPort(root, member)`, the port a local Workers dev run serves a service on, from the dev facts
 *          `stackra dev` wrote (`.stackra/dev/ports.json`, lane shift applied): the member's own dev port when its
 *          runway gives one, else a port counted up from the gateway port (`environments.dev.infra.gateway.port`, where
 *          the self-hosted runtime would serve every service), else up from `DEV_WORKER_DEFAULTS.port`. The surfaces and
 *          apps that call the local services then reach the first Worker where they reached the runtime.
 *          Each Workers service is its own `wrangler dev` process, so services cannot share the gateway port the way
 *          they share the self-hosted runtime: the generated service members of the root runway's
 *          `targets.cloudflare-workers.members` that have no own dev port take the gateway port and the ones after it,
 *          one each, in the order runway.yaml lists them. A root `stackra dev` that fans out to two services therefore
 *          starts both, instead of the second stopping on a port already in use.
 * Boundary: reads two files; a missing or broken dev facts file gives the default (`stackra dev` checked it before
 *           writing), and a missing or broken runway.yaml counts this member alone. The dev facts key members by their
 *           folder name (Runway's `readRunways`), so the member's own port is looked up by the last segment of its
 *           `path`, which need not equal its `targets.cloudflare-workers` key. A port above 65535 is never answered:
 *           the count stops at the last port.
 * Runtime: node
 * Governing contract: ADR 0296 (decision 1: the dev facts); ADR 0542 (decision 1); STA-3294 (Q10).
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { parse } from "yaml";

import { DEV_WORKER_DEFAULTS } from "#node/dev-worker/constants/dev-worker-defaults.constant";

/** Where `stackra dev` writes the dev facts under the workspace root (Runway's `DEV_FACTS_PATH`, ADR 0296). */
const DEV_FACTS_FILE = join(".stackra", "dev", "ports.json");

/** The highest TCP port. */
const LAST_PORT = 65_535;

/** The dev facts fields this reads. */
type DevFacts = {
  readonly members?: Readonly<Record<string, { readonly port?: unknown } | undefined>>;
  readonly infra?: { readonly gateway?: { readonly port?: unknown } };
};

/** A TCP port number, or undefined. */
const portOf = (value: unknown): number | undefined =>
  typeof value === "number" && Number.isInteger(value) && value > 0 && value <= LAST_PORT
    ? value
    : undefined;

/** The field `key` of a mapping, or undefined. */
function fieldOf(value: unknown, key: string): unknown {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Readonly<Record<string, unknown>>)[key]
    : undefined;
}

/** The parsed dev facts, or none when the file is missing or broken. */
function readFacts(root: string): DevFacts {
  const file = join(root, DEV_FACTS_FILE);
  if (!existsSync(file)) return {};
  try {
    const parsed = JSON.parse(readFileSync(file, "utf8")) as unknown;
    return typeof parsed === "object" && parsed !== null ? (parsed as DevFacts) : {};
  } catch {
    return {};
  }
}

/**
 * The generated Workers service members of the root runway, in its order: each key with the folder name its dev facts
 * use. Only members with a `service` block count, as `stackra runway workers:export` exports only those.
 */
function workerServices(root: string): { readonly key: string; readonly folder: string }[] {
  const file = join(root, "runway.yaml");
  let runway: unknown;
  try {
    runway = existsSync(file) ? (parse(readFileSync(file, "utf8")) as unknown) : undefined;
  } catch {
    runway = undefined;
  }
  const members = fieldOf(fieldOf(fieldOf(runway, "targets"), "cloudflare-workers"), "members");
  if (typeof members !== "object" || members === null || Array.isArray(members)) return [];
  return Object.entries(members as Readonly<Record<string, unknown>>).flatMap(([key, member]) => {
    const path = fieldOf(member, "path");
    if (typeof path !== "string" || fieldOf(member, "service") === undefined) return [];
    // The last non-empty segment: `services/billing/` names `billing`.
    const folder = path.split("/").findLast((part) => part !== "") ?? key;
    return [{ key, folder }];
  });
}

/**
 * The dev port of the Workers service `member`.
 *
 * @param root - the workspace root.
 * @param member - the service's `targets.cloudflare-workers` key.
 * @example
 * devWorkerPort("/work/acme", "example"); // 4000, or 4100 in lane 1 with portStep 100
 * devWorkerPort("/work/acme", "billing"); // 4001 when billing is listed after example and neither has a dev port
 */
export function devWorkerPort(root: string, member: string): number {
  const facts = readFacts(root);
  const services = workerServices(root);
  const own = (folder: string): number | undefined => portOf(facts.members?.[folder]?.port);
  const self = services.find((row) => row.key === member) ?? { key: member, folder: member };
  const port = own(self.folder);
  if (port !== undefined) return port;
  const base = portOf(facts.infra?.gateway?.port) ?? DEV_WORKER_DEFAULTS.port;
  // The services without their own port share the gateway's range, one port each, in runway order.
  const sharing = services.filter((row) => own(row.folder) === undefined);
  const index = Math.max(
    0,
    sharing.findIndex((row) => row.key === member),
  );
  return Math.min(base + index, LAST_PORT);
}
