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
 *          So that `stackra dev` starts on the first run (STA-3707), each service's `package.json` gets the local
 *          runtime's devDependencies (`WORKERS_DEV_DEPENDENCIES`: `wrangler` for `wrangler dev`, and
 *          `@electric-sql/pglite-socket` with its `@electric-sql/pglite` peer for `pglite-server`), the root
 *          `pnpm-workspace.yaml` gets the catalog entries they name when the starter lacks them
 *          (`WORKERS_DEV_CATALOGS`, so `catalogMode: strict` resolves them), and its `allowBuilds` lets `workerd`
 *          run the postinstall that fetches the runtime binary `wrangler dev` starts. Each service's `dependencies`
 *          also get the packages of the Durable Object classes the preset selects (`workersRuntimeDependencies`:
 *          `@stackra/cache` and `@stackra/locking`, `catalog:stackra`), so the Workers entry gen writes, which
 *          re-exports `LockObject` and `CacheObject` from their `./worker` modules, resolves (STA-3765).
 *          A package a service of the starter installs may bring a preset of its own (Runway's
 *          `WORKERS_PACKAGE_PRESETS`, STA-3671): its config defaults go into every environment beside the target's, and
 *          each such service's member gets a Secrets Store block binding the secrets those drivers read, its store id
 *          named by an env var (`<SERVICE>_SECRETS_STORE_ID`) and each store secret name per environment
 *          (`<service>_{environment}_<secret>`, lower case). `@stackra/tenancy` is one: tenant data keys on the
 *          `secret` KeyProvider and the `postgres` store, with the root key `STACKRA_TENANT_ROOT_KEYS` in the Secrets
 *          Store, which gen requires of every Workers environment.
 * Boundary: pure: edits the YAML document in memory, keeping its comments, and returns new files. Writes names only
 *           (env var names, driver names, store secret names), never an id or a value. A value the starter already sets
 *           is overwritten field by field, never the rest of its config. The presets are Runway's, so this file holds no
 *           driver or secret name of its own. A starter with no root `runway.yaml` is returned
 *           as it is. The filesystem disk is left to the app (`filesystem.disk: r2` once it uses files), because a
 *           config key for a package the app does not install is refused; for the same reason a package preset is
 *           written only when some service of the starter declares the package (in `dependencies` or
 *           `devDependencies`), and its Secrets Store refs only on those services' members. A member the starter
 *           already declares is left as it is.
 * Runtime: node
 * Governing contract: ADR 0542 (decisions 2, 4 and 9: an opt-in target, the drivers by config); ADR 0515 (`create`);
 *                     plan item A42 (the hosting preset); STA-3294 (Q10: dev on Workers with no Docker).
 */
import { WORKERS_PACKAGE_PRESETS, WORKERS_SERVICE_CONFIG } from "@stackra/runway";
import type { WorkersPackagePreset } from "@stackra/runway";
import { isMap, isScalar, parseDocument } from "yaml";

import { WORKERS_DEV_CATALOGS } from "#node/create/constants/workers-dev-catalogs.constant";
import { WORKERS_DEV_DEPENDENCIES } from "#node/create/constants/workers-dev-dependencies.constant";
import { workersRuntimeDependencies } from "#node/create/functions/workers-runtime-dependencies.function";
import { addCatalogEntries } from "#node/functions/add-catalog-entries.function";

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

/** Service config defaults (config key to its fields) as paths and values, each path starting with its config key. */
function defaultsOf(
  config: Readonly<Record<string, Readonly<Record<string, unknown>>>>,
): [string[], unknown][] {
  return Object.entries(config).flatMap(([key, fields]) =>
    leavesOf(fields).map(([path, value]): [string[], unknown] => [[key, ...path], value]),
  );
}

/** The Workers target's service config defaults (Runway's preset, ADR 0542 decision 4), as paths and values. */
const WORKERS_DEFAULTS: readonly [string[], unknown][] = defaultsOf(WORKERS_SERVICE_CONFIG);

const decoder = new TextDecoder();
const encoder = new TextEncoder();

/** The package that downloads the Workers runtime binary in its postinstall; `wrangler dev` cannot start without it. */
const WORKERD = "workerd";

/**
 * `fields` sorted by name, for a `package.json` dependency map.
 *
 * @param fields - dependency name to specifier.
 * @returns a new object with the same entries in name order.
 */
function sortedByName(fields: Readonly<Record<string, string>>): Record<string, string> {
  return Object.fromEntries(Object.entries(fields).toSorted(([a], [b]) => a.localeCompare(b)));
}

/**
 * A service's `package.json` with every `WORKERS_DEV_DEPENDENCIES` entry it does not already declare (in
 * `dependencies` or `devDependencies`) added to its devDependencies, and every `workersRuntimeDependencies()` entry it
 * does not declare added to its dependencies; each map stays sorted by name. The text is re-serialised with two-space
 * indents; `create` formats the app after the install.
 *
 * @param bytes - the service's `package.json`.
 * @returns the new file, or `bytes` itself when nothing was missing.
 * @throws SyntaxError when the file is not JSON.
 */
function withWorkersDependencies(bytes: Uint8Array): Uint8Array {
  const manifest = JSON.parse(decoder.decode(bytes)) as Record<string, unknown>;
  const declared = (field: string): Record<string, string> => {
    const value = manifest[field];
    return typeof value === "object" && value !== null
      ? { ...(value as Record<string, string>) }
      : {};
  };
  const dependencies = declared("dependencies");
  const devDependencies = declared("devDependencies");
  const missing = (name: string): boolean => !(name in dependencies || name in devDependencies);
  let changedDev = false;
  let changedRuntime = false;
  for (const [name, specifier] of Object.entries(WORKERS_DEV_DEPENDENCIES)) {
    if (!missing(name)) continue;
    devDependencies[name] = specifier;
    changedDev = true;
  }
  for (const [name, specifier] of Object.entries(workersRuntimeDependencies())) {
    if (!missing(name)) continue;
    dependencies[name] = specifier;
    changedRuntime = true;
  }
  if (!changedDev && !changedRuntime) return bytes;
  if (changedRuntime) manifest["dependencies"] = sortedByName(dependencies);
  if (changedDev) manifest["devDependencies"] = sortedByName(devDependencies);
  return encoder.encode(`${JSON.stringify(manifest, null, 2)}\n`);
}

/**
 * The root `pnpm-workspace.yaml` with the catalog entries the Workers devDependencies name (only those missing) and
 * `allowBuilds.workerd: true` (only when the file has an `allowBuilds` map without a `workerd` entry: an explicit
 * `false` is the app's own reviewed choice and stays).
 *
 * @param bytes - the starter's `pnpm-workspace.yaml`.
 * @returns the new file, or `bytes` itself when nothing was missing.
 * @throws Error when the file does not parse.
 */
function withWorkersCatalogs(bytes: Uint8Array): Uint8Array {
  // The CLI version only fills a missing `catalog:stackra` entry, which these dependencies never name.
  const catalogs = addCatalogEntries(
    decoder.decode(bytes),
    WORKERS_DEV_DEPENDENCIES,
    "",
    WORKERS_DEV_CATALOGS,
  );
  const document = parseDocument(catalogs.content);
  if (document.errors.length > 0)
    throw new Error(
      `pnpm-workspace.yaml does not parse: ${document.errors[0]?.message ?? "unknown error"}`,
    );
  const builds = document.get("allowBuilds", true);
  const allowWorkerd = isMap(builds) && !builds.has(WORKERD);
  if (allowWorkerd) {
    builds.set(WORKERD, true);
    const pair = builds.items.at(-1);
    if (pair !== undefined && isScalar(pair.key))
      pair.key.commentBefore =
        " Cloudflare's Workers runtime, pulled in by wrangler: its postinstall fetches the binary `wrangler dev` runs.";
  }
  if (catalogs.added.length === 0 && !allowWorkerd) return bytes;
  return encoder.encode(document.toString({ lineWidth: 0 }));
}

/** The SCREAMING_SNAKE form of a member name (`notes-api` → `NOTES_API`). */
const screaming = (name: string): string => name.toUpperCase().replaceAll(/[^A-Z0-9]+/g, "_");

/**
 * The package presets (`WORKERS_PACKAGE_PRESETS`) a service's `package.json` selects: one per package it declares in
 * `dependencies` or `devDependencies`, in the presets' order. A manifest that does not parse selects none (the install
 * reports it).
 *
 * @param bytes - the service's `package.json`, when the starter has one.
 * @returns the presets of the packages the service installs.
 */
function presetsOf(bytes: Uint8Array | undefined): WorkersPackagePreset[] {
  if (bytes === undefined) return [];
  let manifest: Record<string, unknown>;
  try {
    manifest = JSON.parse(decoder.decode(bytes)) as Record<string, unknown>;
  } catch {
    return [];
  }
  const declares = (name: string): boolean =>
    ["dependencies", "devDependencies"].some((field) => {
      const value = manifest[field];
      return typeof value === "object" && value !== null && Object.hasOwn(value, name);
    });
  return Object.entries(WORKERS_PACKAGE_PRESETS)
    .filter(([name]) => declares(name))
    .map(([, preset]) => preset);
}

/**
 * The Secrets Store block of a service whose packages' drivers read secrets, or undefined when they read none: the
 * store id's env var (`<SERVICE>_SECRETS_STORE_ID`) and each secret bound under its own name from a store secret named
 * per environment (`example_{environment}_stackra_tenant_root_keys`), so staging and production never share one.
 *
 * @param service - the member name (`notes-api`).
 * @param presets - the presets the service selects.
 */
function secretsStoreOf(
  service: string,
  presets: readonly WorkersPackagePreset[],
): { storeId: string; secrets: Record<string, string> } | undefined {
  const names = [...new Set(presets.flatMap((preset) => Object.keys(preset.secrets)))];
  if (names.length === 0) return undefined;
  const prefix = screaming(service).toLowerCase();
  return {
    // Env var names the deploy job holds; the store id never enters git (ADR 0173).
    storeId: `${screaming(service)}_SECRETS_STORE_ID`,
    secrets: Object.fromEntries(
      names.map((name) => [name, `${prefix}_{environment}_${name.toLowerCase()}`]),
    ),
  };
}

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

  // One generated service member per service of the starter, each a `services/<name>` folder with a package.json, and
  // the package presets each one selects.
  const services = [...files.keys()]
    .map((path) => /^services\/([a-z0-9][a-z0-9-]*)\/package\.json$/.exec(path)?.[1])
    .filter((name): name is string => name !== undefined);
  const presets = new Map(
    services.map((service) => [service, presetsOf(files.get(`services/${service}/package.json`))]),
  );
  // Each package preset once, whichever services select it: the environment defaults are shared by every service.
  const packageDefaults = [...new Set([...presets.values()].flat())].flatMap((preset) =>
    defaultsOf(preset.config),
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
    for (const [path, value] of [...WORKERS_DEFAULTS, ...packageDefaults])
      document.setIn(
        ["environments", environment, "defaults", "service", "config", ...path],
        value,
      );
  }

  if (!document.hasIn(["targets", "cloudflare-workers", "compatibilityDate"]))
    document.setIn(["targets", "cloudflare-workers", "compatibilityDate"], COMPATIBILITY_DATE);
  for (const service of services) {
    const at = ["targets", "cloudflare-workers", "members", service];
    if (document.hasIn(at)) continue;
    const secretsStore = secretsStoreOf(service, presets.get(service) ?? []);
    document.setIn(
      at,
      document.createNode({
        path: `services/${service}`,
        service: {
          // Env var names the deploy job holds; the ids themselves never enter git (ADR 0173).
          hyperdrive: { id: `${screaming(service)}_HYPERDRIVE_ID` },
          ...(secretsStore === undefined ? {} : { secretsStore }),
        },
      }),
    );
  }
  const members = document.getIn(["targets", "cloudflare-workers", "members"], true);
  if (isMap(members))
    members.commentBefore =
      " Generated services on Cloudflare Workers (ADR 0542), private behind the product's API gateway (STA-3827):\n" +
      " give the gateway the API host (`gateway.environments.<env>.customDomains`), never a service.";
  out.set("runway.yaml", encoder.encode(document.toString()));

  // The local runtime `stackra dev` starts for each service (its bins in the service, its versions in the catalogs)
  // and the packages of the Durable Object classes the preset binds.
  for (const service of services) {
    const path = `services/${service}/package.json`;
    const manifest = files.get(path);
    if (manifest !== undefined) out.set(path, withWorkersDependencies(manifest));
  }
  const workspace = files.get("pnpm-workspace.yaml");
  if (workspace !== undefined && services.length > 0)
    out.set("pnpm-workspace.yaml", withWorkersCatalogs(workspace));
  return out;
}
