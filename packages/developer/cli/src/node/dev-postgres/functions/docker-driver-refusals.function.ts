/**
 * Stackra file contract:
 * Purpose: `dockerDriverRefusals(root, cwd, options)`, the lines a `stackra dev --postgres` run stops with because a
 *          member still needs Docker: (1) each service member at or under `cwd` whose dev config selects a driver
 *          served by a dev compose container (`CONTAINER_DRIVER_KINDS`: `valkey`, `s3`, `smtp`, `clamav`) while the root
 *          runway's `environments.dev.infra` runs that kind, naming the member, the config path and the container;
 *          (2) unless `--no-infra`, each other container the dev compose would start (`planDevInfra`: every block not
 *          `when: opt-in`, and the opt-ins `--infra` asks for). `[]` when nothing needs Docker.
 * Boundary: reads `runway.yaml` files and member manifests; writes nothing. A member's dev config is its runway's
 *           `environments.dev.config`, each section falling back to the root's `environments.dev.defaults.service.config`
 *           (as `checkRequires` reads the cache driver); every `driver` or `scanner` value inside is read. An
 *           unreadable runway counts as empty; a dev compose that breaks its schema is left to `startDevInfra`, which
 *           refuses it with its own lines.
 * Runtime: node
 * Governing contract: STA-3294 (question 10, item 2 of the spike's plan; risk R5: driver containers still need
 *                     Docker); ADR 0199 (decision 3); ADR 0296 (decision 5).
 */
import { existsSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";

import { parse } from "yaml";

import { planDevInfra } from "#node/dev-infra/functions/plan-dev-infra.function";
import { CONTAINER_DRIVER_KINDS } from "#node/dev-postgres/constants/container-driver-kinds.constant";
import { readManifestMembers } from "#node/functions/read-workspace-members.function";

/** The config keys whose value names a driver. */
const DRIVER_KEYS = new Set(["driver", "scanner"]);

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
    return driverSelections(item, at);
  });
}

/**
 * Why this `--postgres` run must not start: the members and containers that still need Docker.
 *
 * @param root - the workspace root.
 * @param cwd - where `stackra dev` runs; only the members at or under it count.
 * @param options - the dev lane, the `--infra` opt-ins, and whether `--no-infra` skips the dev compose.
 * @returns one refusal line each, or `[]`.
 * @example
 * dockerDriverRefusals("/repo", "/repo", { lane: 0, optIn: [], noInfra: false });
 * // ["stackra dev --postgres: @acme/shop selects config.cache.driver: valkey for dev, …"]
 */
export function dockerDriverRefusals(
  root: string,
  cwd: string,
  options: { readonly lane: number; readonly optIn: readonly string[]; readonly noInfra: boolean },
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
    // Each section the member does not set comes from the root's service defaults.
    const config = { ...defaults, ...own };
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
  if (options.noInfra) return lines;
  for (const service of plan.services) {
    const starts = !service.optIn || options.optIn.includes(service.name);
    if (!starts || named.has(service.name)) continue;
    lines.push(
      `stackra dev --postgres: environments.dev.infra.${service.name} starts a container, which needs Docker; add --no-infra, or run \`stackra dev\` without --postgres`,
    );
  }
  return lines;
}
