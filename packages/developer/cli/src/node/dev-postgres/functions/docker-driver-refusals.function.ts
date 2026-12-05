/**
 * Stackra file contract:
 * Purpose: `dockerDriverRefusals(root, cwd, options)`, the lines a `stackra dev --postgres` run stops with because a
 *          member still needs Docker: (1) each service member at or under `cwd` whose dev config selects a driver
 *          served by a dev compose container (`CONTAINER_DRIVER_KINDS`: `valkey`, `s3`, `smtp`, `clamav`) while the root
 *          runway's `environments.dev.infra` runs that kind, naming the member, the config path and the container;
 *          (2) unless `--no-infra`, or in a member run turbo started from a root run (which already decided it,
 *          review M4), each other container the dev compose would start (`planDevInfra`: every block not
 *          `when: opt-in`, and the opt-ins `--infra` asks for). `[]` when nothing needs Docker.
 * Boundary: reads `runway.yaml` files and member manifests; writes nothing. A member's dev config is its runway's
 *           `environments.dev.config` over the root's `environments.dev.defaults.service.config`, field by field
 *           within each section as gen merges them, so `cache: { ttl: 60 }` still inherits the root's
 *           `cache.driver` (review L2); every `driver` or `scanner` value, and every value under a `stores` map
 *           (`actions.stores.idempotency: valkey`), is read. An
 *           unreadable runway counts as empty; a dev compose that breaks its schema is left to `startDevInfra`, which
 *           refuses it with its own lines.
 * Runtime: node
 * Governing contract: STA-3294 (question 10, item 2 of the spike's plan; risk R5: driver containers still need
 *                     Docker; review M4, L2); ADR 0199 (decision 3); ADR 0296 (decision 5).
 */
import { existsSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";

import { parse } from "yaml";

import { planDevInfra } from "#node/dev-infra/functions/plan-dev-infra.function";
import { CONTAINER_DRIVER_KINDS } from "#node/dev-postgres/constants/container-driver-kinds.constant";
import { readManifestMembers } from "#node/functions/read-workspace-members.function";

/** The config keys whose value names a driver. */
const DRIVER_KEYS = new Set(["driver", "scanner"]);

/** The config keys whose map holds one driver per entry (`actions.stores.<store>: valkey`). */
const DRIVER_MAPS = new Set(["stores"]);

/** A plain object, or an empty one: runways are read loosely here, since `stackra validate` checks them. */
const mapping = (value: unknown): Readonly<Record<string, unknown>> =>
  typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};

/**
 * A YAML file, parsed, or undefined when it is absent or unreadable.
 *
 * @param path - the file.
 * @returns its parsed value.
 */
function readYaml(path: string): unknown {
  try {
    return existsSync(path) ? (parse(readFileSync(path, "utf8")) as unknown) : undefined;
  } catch {
    return undefined;
  }
}

/**
 * Every driver selection inside a config tree, with its dotted path.
 *
 * @param value - a config section or value.
 * @param path - the path to `value`.
 * @returns `[path, driver]` pairs, depth first.
 */
function driverSelections(value: unknown, path: string): [string, string][] {
  return Object.entries(mapping(value)).flatMap(([key, item]): [string, string][] => {
    const at = `${path}.${key}`;
    if (DRIVER_KEYS.has(key) && typeof item === "string") return [[at, item]];
    if (DRIVER_MAPS.has(key))
      return Object.entries(mapping(item)).flatMap(([store, driver]): [string, string][] =>
        typeof driver === "string"
          ? [[`${at}.${store}`, driver]]
          : driverSelections(driver, `${at}.${store}`),
      );
    return driverSelections(item, at);
  });
}

/**
 * The member's dev config: the root's service defaults with the member's own over them, field by field within each
 * section (as gen merges a member runway's `config` over the defaults).
 *
 * @param defaults - the root's `environments.dev.defaults.service.config`.
 * @param own - the member's `environments.dev.config`.
 * @returns the merged config.
 */
function mergedConfig(
  defaults: Readonly<Record<string, unknown>>,
  own: Readonly<Record<string, unknown>>,
): Record<string, unknown> {
  const merged: Record<string, unknown> = { ...defaults };
  for (const [section, value] of Object.entries(own)) {
    const base = defaults[section];
    const both =
      typeof base === "object" &&
      base !== null &&
      !Array.isArray(base) &&
      typeof value === "object" &&
      value !== null &&
      !Array.isArray(value);
    merged[section] = both ? { ...mapping(base), ...mapping(value) } : value;
  }
  return merged;
}

/**
 * Why this `--postgres` run must not start: the members and containers that still need Docker.
 *
 * @param root - the workspace root.
 * @param cwd - where `stackra dev` runs; only the members at or under it count.
 * @param options - the dev lane, the `--infra` opt-ins, whether `--no-infra` skips the dev compose, and whether this
 *                  is a member run turbo started from a root run (`TURBO_HASH`), whose root already checked (2).
 * @returns one refusal line each, or `[]`.
 * @example
 * dockerDriverRefusals("/repo", "/repo", { lane: 0, optIn: [], noInfra: false });
 * // ["stackra dev --postgres: @acme/shop selects config.cache.driver: valkey for dev, …"]
 */
export function dockerDriverRefusals(
  root: string,
  cwd: string,
  options: {
    readonly lane: number;
    readonly optIn: readonly string[];
    readonly noInfra: boolean;
    readonly turboMember?: boolean;
  },
): string[] {
  const plan = planDevInfra(root, options.lane, options.optIn);
  // A plan the runway refuses is `startDevInfra`'s to report, with its own codes.
  if (plan === undefined || plan.issues.length > 0) return [];
  const kinds = new Map(plan.services.map((service) => [service.kind, service.name]));
  const runway = mapping(readYaml(join(root, "runway.yaml")));
  const defaults = mapping(
    mapping(mapping(mapping(mapping(runway["environments"])["dev"])["defaults"])["service"])[
      "config"
    ],
  );
  const scope = relative(root, cwd);
  const lines: string[] = [];
  const named = new Set<string>();
  const members = existsSync(join(root, "pnpm-workspace.yaml")) ? readManifestMembers(root) : [];
  for (const member of members) {
    if (scope !== "" && member.dir !== scope && !member.dir.startsWith(`${scope}/`)) continue;
    if (mapping(member.manifest["stackra"])["tier"] !== "service") continue;
    const own = mapping(
      mapping(
        mapping(mapping(readYaml(join(root, member.dir, "runway.yaml")))["environments"])["dev"],
      )["config"],
    );
    // The root's service defaults under the member's own, field by field within each section.
    const config = mergedConfig(defaults, own);
    for (const [path, driver] of driverSelections(config, "config")) {
      const kind = CONTAINER_DRIVER_KINDS[driver];
      const block = kind === undefined ? undefined : kinds.get(kind);
      if (block === undefined) continue;
      named.add(block);
      lines.push(
        `stackra dev --postgres: ${member.name} selects ${path}: ${driver} for dev, served by the ${block} container, which needs Docker; pick a driver that runs without a container for dev, or run \`stackra dev\` without --postgres`,
      );
    }
  }
  // The containers themselves are the root run's to start or refuse; a turbo member run never starts them.
  if (options.noInfra || options.turboMember === true) return lines;
  for (const service of plan.services) {
    const starts = !service.optIn || options.optIn.includes(service.name);
    if (!starts || named.has(service.name)) continue;
    lines.push(
      `stackra dev --postgres: environments.dev.infra.${service.name} starts a container, which needs Docker; add --no-infra, or run \`stackra dev\` without --postgres`,
    );
  }
  return lines;
}
