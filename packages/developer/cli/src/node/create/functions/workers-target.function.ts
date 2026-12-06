/**
 * Stackra file contract:
 * Purpose: `workersTarget(files)`, what `stackra create --target workers` changes in the starter's root `runway.yaml`
 *          so the new app's services run on Cloudflare Workers in every deployed environment (ADR 0542): the hosting
 *          preset `cloudflare` (services and web apps to `cloudflare-workers`; an environment that writes its own
 *          `destinations` gets `services: cloudflare-workers` there), the Workers drivers as each deployed
 *          environment's service config defaults (`queue.driver` and `queue.broker.driver` `cloudflare_queues`,
 *          `database.driver` `hyperdrive`, `locking.driver` `durable_object`), and one `targets.cloudflare-workers`
 *          member with a `service` block per service of the starter, its Hyperdrive id named by an env var
 *          (`<SERVICE>_HYPERDRIVE_ID`). Dev keeps the self-hosted engine: `stackra dev` runs on the developer's machine.
 * Boundary: pure: edits the YAML document in memory, keeping its comments, and returns new files. Writes names only
 *           (env var names, driver names), never an id or a value. A starter with no root `runway.yaml` is returned
 *           as it is. The filesystem disk is left to the app (`filesystem.disk: r2` once it uses files), because a
 *           config key for a package the app does not install is refused.
 * Runtime: node
 * Governing contract: ADR 0542 (decisions 2, 4 and 9: an opt-in target, the drivers by config); ADR 0515 (`create`);
 *                     plan item A42 (the hosting preset).
 */
import { isMap, isScalar, parseDocument } from "yaml";

/** The environment the developer runs on; never sent to Workers. */
const DEV = "dev";

/** The compatibility date of the Workers build: the workerd the repository's wrangler locks (1.20261006). */
const COMPATIBILITY_DATE = "2026-10-06";

/** The service config defaults that select the Workers drivers (ADR 0542 decision 4). */
const WORKERS_DRIVERS: readonly (readonly [readonly string[], string])[] = [
  [["queue", "driver"], "cloudflare_queues"],
  [["queue", "broker", "driver"], "cloudflare_queues"],
  [["database", "driver"], "hyperdrive"],
  [["locking", "driver"], "durable_object"],
];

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
  for (const environment of names.filter((name) => name !== DEV)) {
    // An environment with its own destinations takes no preset: it names the Workers target itself.
    if (document.hasIn(["environments", environment, "destinations"]))
      document.setIn(
        ["environments", environment, "destinations", "services"],
        "cloudflare-workers",
      );
    for (const [path, driver] of WORKERS_DRIVERS)
      document.setIn(
        ["environments", environment, "defaults", "service", "config", ...path],
        driver,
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
