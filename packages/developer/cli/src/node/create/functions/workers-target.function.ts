/**
 * Stackra file contract:
 * Purpose: `workersTarget(files)`, what `stackra create --target workers` changes in the starter's root `runway.yaml`
 *          so the new app's services run on Cloudflare Workers in every deployed environment (ADR 0542): the hosting
 *          preset `cloudflare` (services and web apps to `cloudflare-workers`; an environment that writes its own
 *          `destinations` gets `services: cloudflare-workers` there), the Workers target's preset as each deployed
 *          environment's service config defaults (Runway's `WORKERS_SERVICE_CONFIG`: `queue.driver` and
 *          `queue.broker.driver` `cloudflare_queues`, `database.driver` `hyperdrive`, `locking.driver` and
 *          `cache.driver` `durable_object`, `app.edge.nonces` `cache`), and one `targets.cloudflare-workers`
 *          member with a `service` block per service of the starter, its Hyperdrive id named by an env var
 *          (`<SERVICE>_HYPERDRIVE_ID`). Dev runs on Workers too, on the developer's machine: the dev environment gets
 *          `destinations.services: cloudflare-workers` (the hosting preset never sends dev anywhere, so it is written)
 *          and the same preset as its service config defaults, so `stackra dev` serves each service on local workerd
 *          with no Docker (`DevServiceRuntime.Worker`, STA-3294 Q10) and gen checks the dev drivers as it checks the
 *          deployed ones. Removing the dev line puts dev back on the self-hosted engine.
 * Boundary: pure: edits the YAML document in memory, keeping its comments, and returns new files. Writes names only
 *           (env var names, driver names), never an id or a value. A value the starter already sets is overwritten
 *           field by field, never the rest of its config. The preset is Runway's, so this file holds no driver name of
 *           its own. A starter with no root `runway.yaml` is returned
 *           as it is. The filesystem disk is left to the app (`filesystem.disk: r2` once it uses files), because a
 *           config key for a package the app does not install is refused.
 * Runtime: node
 * Governing contract: ADR 0542 (decisions 2, 4 and 9: an opt-in target, the drivers by config); ADR 0515 (`create`);
 *                     plan item A42 (the hosting preset); STA-3294 (Q10: dev on Workers with no Docker).
 */
import { WORKERS_SERVICE_CONFIG } from "@stackra/runway";
import { isMap, isScalar, parseDocument } from "yaml";

/** The environment the developer runs on: no preset reaches it, so its Workers destination is written. */
const DEV = "dev";

/** The compatibility date of the Workers build: the workerd the repository's wrangler locks (1.20261006). */
const COMPATIBILITY_DATE = "2026-10-06";

/**
 * Every leaf of `fields` as its path and value (`{ broker: { driver: "x" } }` → `[["broker", "driver"], "x"]`), so the
 * preset is written field by field and a value the starter sets beside it stays.
 */
function leavesOf(
  fields: Readonly<Record<string, unknown>>,
  at: readonly string[] = [],
): [string[], unknown][] {
  return Object.entries(fields).flatMap(([name, value]): [string[], unknown][] =>
    typeof value === "object" && value !== null && !Array.isArray(value)
      ? leavesOf(value as Readonly<Record<string, unknown>>, [...at, name])
      : [[[...at, name], value]],
  );
}

/** The Workers target's service config defaults (Runway's preset, ADR 0542 decision 4), as paths and values. */
const WORKERS_DEFAULTS: readonly [string[], unknown][] = Object.entries(
  WORKERS_SERVICE_CONFIG,
).flatMap(([key, fields]) =>
  leavesOf(fields).map(([path, value]): [string[], unknown] => [[key, ...path], value]),
);

const decoder = new TextDecoder();
const encoder = new TextEncoder();

/** The SCREAMING_SNAKE form of a member name (`notes-api` → `NOTES_API`). */
const screaming = (name: string): string => name.toUpperCase().replaceAll(/[^A-Z0-9]+/g, "_");

/**
 * `files` with the root runway sending the app's services to Cloudflare Workers.
 *
 * @param files - the starter's files after the profile and the metadata answers.
 * @throws Error when the root `runway.yaml` does not parse.
 * @example
 * const files = workersTarget(appMetadata(written, answers));
 * // runway.yaml: hosting: cloudflare, targets.cloudflare-workers.members.example.service.hyperdrive.id: EXAMPLE_HYPERDRIVE_ID
 */
export function workersTarget(files: ReadonlyMap<string, Uint8Array>): Map<string, Uint8Array> {
  const out = new Map(files);
  const bytes = files.get("runway.yaml");
  if (bytes === undefined) return out;
  const document = parseDocument(decoder.decode(bytes));
  if (document.errors.length > 0)
    throw new Error(
      `runway.yaml does not parse: ${document.errors[0]?.message ?? "unknown error"}`,
    );

  document.set("hosting", "cloudflare");
  const environments = document.get("environments");
  const names = isMap(environments)
    ? environments.items.map((pair) =>
        isScalar(pair.key) ? String(pair.key.value) : String(pair.key),
      )
    : [];
  for (const environment of names) {
    // An environment with its own destinations takes no preset: it names the Workers target itself. Dev never takes
    // the preset (dev never ships), so it always names it: `stackra dev` then runs the services on local workerd.
    if (environment === DEV || document.hasIn(["environments", environment, "destinations"]))
      document.setIn(
        ["environments", environment, "destinations", "services"],
        "cloudflare-workers",
      );
    for (const [path, value] of WORKERS_DEFAULTS)
      document.setIn(
        ["environments", environment, "defaults", "service", "config", ...path],
        value,
      );
  }

  // One generated service member per service of the starter, each a `services/<name>` folder with a package.json.
  const services = [...files.keys()]
    .map((path) => /^services\/([a-z0-9][a-z0-9-]*)\/package\.json$/.exec(path)?.[1])
    .filter((name): name is string => name !== undefined);
  if (!document.hasIn(["targets", "cloudflare-workers", "compatibilityDate"]))
    document.setIn(["targets", "cloudflare-workers", "compatibilityDate"], COMPATIBILITY_DATE);
  for (const service of services) {
    const at = ["targets", "cloudflare-workers", "members", service];
    if (document.hasIn(at)) continue;
    document.setIn(
      at,
      document.createNode({
        path: `services/${service}`,
        // Env var names the deploy job holds; the ids themselves never enter git (ADR 0173).
        service: { hyperdrive: { id: `${screaming(service)}_HYPERDRIVE_ID` } },
      }),
    );
  }
  const members = document.getIn(["targets", "cloudflare-workers", "members"], true);
  if (isMap(members))
    members.commentBefore =
      " Generated services on Cloudflare Workers (ADR 0542): add `customDomains` for the smoke checks.";
  out.set("runway.yaml", encoder.encode(document.toString()));
  return out;
}
