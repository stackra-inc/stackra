/**
 * Stackra file contract:
 * Purpose: `readWorkerTarget`, the Workers target of the service at `root` (ADR 0542 decision 2): the environments
 *          whose `destinations.services` is `cloudflare-workers` or `cloudflare-wfp` (the one-Worker app bundle of
 *          the ADR's amendment of 2026-12-08, whose `targets.cloudflare-wfp` block stands in for a member block when
 *          the service has none) (the member's own `runway.yaml` over the repository's
 *          root one), or that take it from the root's hosting preset: under `hosting: cloudflare` a deployed
 *          environment (preview, staging, production) that writes no `destinations` block ships its services to
 *          `cloudflare-workers`, as Runway's `resolveRootRunway` gives it (a root naming no environment has all
 *          three), the cron mode its Runway values set (`scheduler.workers.mode`), the Secrets Store refs its
 *          `targets.cloudflare-workers.members.<key>.service.secretsStore.secrets` lists, the queue name prefix its
 *          `service.queues.namePrefix` sets, and the version and probe names (`WORKER_TARGET_DEFAULTS`).
 * Boundary: reads `runway.yaml` files only; never throws for a missing or malformed file (that is Runway's check), it
 *           answers `undefined` when no environment sends the service to Workers, so gen writes no Workers file. The
 *           member entry is found by its key (the member) or by its `path` (the service folder relative to the
 *           repository). A Secrets Store ref binds under its env name (`secrets_store_secrets[].binding` equals the
 *           name), so the runtime reads it from the binding of the same name. The cron mode is the first Workers
 *           environment's that sets one (environments in name order), else `tick`: the facts and the entry are shared
 *           by every environment, so one mode holds for all of them. The queue prefix is read only when it has the form
 *           Runway's settings schema accepts (`QUEUE_PREFIX`); anything else is left to Runway's check and reads as none,
 *           so the entry's queue handlers are keyed by the same name Runway gives the queue.
 * Runtime: node
 * Governing contract: ADR 0542 (decisions 2 and 4); ADR 0296 (Runway's values).
 */
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";

import { parse } from "yaml";

import { WORKER_TARGET_DEFAULTS } from "#core/constants/worker-target-defaults.constant";
import type { MemberIR } from "#core/types/member-ir.type";
import type { WorkerTargetIR } from "#core/types/worker-target-ir.type";

/** The Runway destination that runs a service on its own Worker. */
const WORKERS = "cloudflare-workers";

/**
 * The Runway destination that bundles an app's services into one Workers for Platforms user Worker (ADR 0542 amendment
 * of 2026-12-08): each service still gets its own Workers entry, which the bundle imports.
 */
const WFP = "cloudflare-wfp";

/** The destinations whose services gen writes a Workers target for. */
const WORKERS_DESTINATIONS: ReadonlySet<unknown> = new Set([WORKERS, WFP]);

/** The hosting preset that sends a deployed environment's services to Workers (Runway's `HostingPreset.Cloudflare`). */
const CLOUDFLARE = "cloudflare";

/** The environments a deploy reaches, which take the hosting preset; dev runs on the developer's machine. */
const DEPLOYED: ReadonlySet<string> = new Set(["preview", "staging", "production"]);

/** A queue name prefix as Runway's Workers settings schema accepts it: empty, or lower-case words ending in `-`. */
const QUEUE_PREFIX = /^(?:[a-z0-9][a-z0-9-]*-)?$/;

/** A mapping's entries, or none when `value` is not a mapping. */
function entriesOf(value: unknown): [string, unknown][] {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? Object.entries(value as Record<string, unknown>)
    : [];
}

/** The field `key` of a mapping, or undefined. */
function fieldOf(value: unknown, key: string): unknown {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)[key]
    : undefined;
}

/** The repository root above `root` (the nearest folder with `pnpm-workspace.yaml`), or undefined. */
function repositoryRootOf(root: string): string | undefined {
  for (let directory = root; ; directory = dirname(directory)) {
    if (existsSync(join(directory, "pnpm-workspace.yaml"))) return directory;
    if (dirname(directory) === directory) return undefined;
  }
}

/** The parsed runway file at `file`, or undefined when there is none or it does not parse. */
function runwayAt(file: string): unknown {
  if (!existsSync(file)) return undefined;
  try {
    return parse(readFileSync(file, "utf8")) as unknown;
  } catch {
    return undefined;
  }
}

/**
 * The Workers target of the service at `root`, or `undefined` when no environment sends it to Workers.
 *
 * @param root - the member root.
 * @param member - the member key.
 * @param runwayConfig - the member's Runway values per environment (`readRunwayConfig`).
 * @example
 * readWorkerTarget("services/notes", "notes", runwayConfig)?.environments; // ["production", "staging"]
 */
export function readWorkerTarget(
  root: string,
  member: string,
  runwayConfig: MemberIR["runwayConfig"],
): WorkerTargetIR | undefined {
  const repository = repositoryRootOf(root);
  const own = runwayAt(join(root, "runway.yaml"));
  const shared = repository === undefined ? undefined : runwayAt(join(repository, "runway.yaml"));
  const destinationOf = (file: unknown, environment: string): unknown =>
    fieldOf(
      fieldOf(fieldOf(fieldOf(file, "environments"), environment), "destinations"),
      "services",
    );
  /** Whether a file's environment writes its own `destinations` block, which takes the preset's place. */
  const writesDestinations = (file: unknown, environment: string): boolean =>
    fieldOf(fieldOf(fieldOf(file, "environments"), environment), "destinations") !== undefined;
  const sharedEnvironments = entriesOf(fieldOf(shared, "environments")).map(([name]) => name);
  const cloudflare = fieldOf(shared, "hosting") === CLOUDFLARE;
  const names = new Set([
    // A root that names no environment has Runway's four, so the preset's deployed ones are there too.
    ...(cloudflare && sharedEnvironments.length === 0 ? DEPLOYED : sharedEnvironments),
    ...entriesOf(fieldOf(own, "environments")).map(([name]) => name),
  ]);
  /** The services destination of `name`: written by the member, else by the root, else the hosting preset's. */
  const destinationOfEnvironment = (name: string): unknown =>
    destinationOf(own, name) ??
    destinationOf(shared, name) ??
    (cloudflare &&
    DEPLOYED.has(name) &&
    !writesDestinations(own, name) &&
    !writesDestinations(shared, name)
      ? WORKERS
      : undefined);
  const environments = [...names]
    .filter((name) => WORKERS_DESTINATIONS.has(destinationOfEnvironment(name)))
    // oxlint-disable-next-line unicorn/no-array-sort -- sorts an array built here; toSorted is ES2023 and the base lib is ES2022
    .sort();
  if (environments.length === 0) return undefined;

  const mode = environments
    .map((name) => fieldOf(fieldOf(runwayConfig?.[name]?.["scheduler"], "workers"), "mode"))
    .find((value) => value === "tick" || value === "triggers");

  const folder = repository === undefined ? undefined : relative(repository, root);
  const members = entriesOf(fieldOf(fieldOf(fieldOf(shared, "targets"), WORKERS), "members"));
  // A service on its own Worker reads its member block; a bundled one reads the bundle's block, whose `service` holds
  // the same Secrets Store and queue settings for every service of the app.
  const settings =
    members.find(
      ([key, value]) =>
        key === member || (folder !== undefined && fieldOf(value, "path") === folder),
    )?.[1] ?? fieldOf(fieldOf(shared, "targets"), WFP);
  const secrets = entriesOf(
    fieldOf(fieldOf(fieldOf(settings, "service"), "secretsStore"), "secrets"),
  );
  const prefix = fieldOf(fieldOf(fieldOf(settings, "service"), "queues"), "namePrefix");
  const queuePrefix = typeof prefix === "string" && QUEUE_PREFIX.test(prefix) ? prefix : "";

  return {
    environments,
    cronMode: mode === "triggers" ? "triggers" : WORKER_TARGET_DEFAULTS.cronMode,
    // Set only when Runway's settings give one, so a target without a prefix reads exactly as before.
    ...(queuePrefix === "" ? {} : { queuePrefix }),
    secretsStore: Object.fromEntries(secrets.map(([name]) => [name, name])),
    version: { ...WORKER_TARGET_DEFAULTS.version },
    probes: { ...WORKER_TARGET_DEFAULTS.probes },
  };
}
