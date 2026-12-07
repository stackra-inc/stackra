/**
 * Stackra file contract:
 * Purpose: `resolveMemberRunway(root, member, kind)`, a member's effective runway (plan items A42 and A55, the
 *          member half): for each environment, the root's defaults for its kind (`environments.<env>.defaults.service`
 *          or `.app`) under the member's own `environments.<env>` block, plus, for a service, `destination`, the place
 *          it ships to in that environment: its own `environments.<env>.destinations.services` when it writes one
 *          (ADR 0542 decision 2: some services of a repository on Workers), else the root's (from the root file or
 *          its hosting preset). The member's other keys (`requires`, `uses`, `secrets`, `health`, …) are its own.
 *          Each value keeps its source: the member file, the root file, the root's preset or a built-in default.
 * Boundary: pure; a view for `stackra runway show --resolved --member`, not a member document (`destination` is not
 *           a member key, and nothing writes the view back). The member file itself stays minimal: the owner's rule
 *           (2026-12-04) is that a member writes only what differs, so nothing here is copied into it. A member's own
 *           `destinations` block shows as `destination`, so the view has one line per environment, whoever set it.
 * Runtime: isomorphic
 * Governing contract: ADR 0296 (decision 1: what a member states; defaults members inherit); ADR 0173 (names only);
 *                     plan A42, A55 (option 4); ADR 0542 (decision 2: the destination per service and environment).
 */
import { Enum } from "@stackra/contracts";

import { DeployKind } from "#core/enums/deploy-kind.enum";
import { RunwayEnvironment } from "#core/enums/runway-environment.enum";
import { RunwayKind } from "#core/enums/runway-kind.enum";
import { RunwayValueSource } from "#core/enums/runway-value-source.enum";
import { mergeRunwayLayers } from "#core/functions/merge-runway-layers.function";
import type { ResolvedRunway } from "#core/types/resolved-runway.type";

/** A plain object as YAML parses a mapping. */
function isMapping(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * The member file with each environment's own `destinations.services` written as `destination`, the view's key, so it
 * overrides the root's line instead of standing beside it. Anything else is returned as it is.
 */
function ownDestinations(member: unknown): unknown {
  if (!isMapping(member) || !isMapping(member["environments"])) return member;
  const environments: Record<string, unknown> = {};
  for (const [name, block] of Object.entries(member["environments"])) {
    const destinations = isMapping(block) ? block["destinations"] : undefined;
    const services = isMapping(destinations) ? destinations[DeployKind.Services] : undefined;
    if (!isMapping(block) || typeof services !== "string") {
      environments[name] = block;
      continue;
    }
    const view: Record<string, unknown> = { destination: services, ...block };
    delete view["destinations"];
    environments[name] = view;
  }
  return { ...member, environments };
}

/**
 * The effective runway of one member.
 *
 * @param root - the root runway resolved by `resolveRootRunway` (its value and sources).
 * @param member - the member's `runway.yaml` as YAML parses it.
 * @param kind - `service` for `services/*`, `app` for `apps/*` and `workers/*`.
 * @example
 * resolveMemberRunway(resolveRootRunway(root), { version: 3, environments: {} }, "service").entries;
 * // [{ path: ["version"], value: 3, source: "member" },
 * //  { path: ["environments", "staging", "destination"], value: "compose", source: "preset" }, …]
 */
export function resolveMemberRunway(
  root: ResolvedRunway,
  member: unknown,
  kind: Exclude<RunwayKind, typeof RunwayKind.Root>,
): ResolvedRunway {
  const rootSource = new Map(
    root.entries.map(({ path, source }) => [JSON.stringify(path), source]),
  );
  const defaultsKey = kind === RunwayKind.Service ? "service" : "app";
  const environments = isMapping(root.value) ? root.value["environments"] : undefined;
  const inherited: Record<string, Record<string, unknown>> = {};
  // In the environment order of ADR 0170, so the view reads dev to production whatever order the root uses.
  for (const name of Enum.values(RunwayEnvironment)) {
    const block = isMapping(environments) ? environments[name] : undefined;
    if (!isMapping(block)) continue;
    const destination = isMapping(block["destinations"])
      ? block["destinations"][DeployKind.Services]
      : undefined;
    const defaults = isMapping(block["defaults"]) ? block["defaults"][defaultsKey] : undefined;
    const view: Record<string, unknown> = {
      // An app's destination depends on its surface (web, mobile, desktop, docs), which its runway does not say.
      ...(kind === RunwayKind.Service && typeof destination === "string" ? { destination } : {}),
      ...(isMapping(defaults) ? defaults : {}),
    };
    if (Object.keys(view).length > 0) inherited[name] = view;
  }
  /** The root's source of an inherited value: the destination line, or the defaults block it was read from. */
  const inheritedSource = (path: readonly string[]): RunwayValueSource => {
    const [, environment, key, ...rest] = path;
    const at =
      key === "destination"
        ? ["environments", environment, "destinations", DeployKind.Services]
        : ["environments", environment, "defaults", defaultsKey, key, ...rest];
    return rootSource.get(JSON.stringify(at)) ?? RunwayValueSource.Root;
  };
  const { value, entries } = mergeRunwayLayers([
    { value: { environments: inherited }, source: inheritedSource },
    {
      value: kind === RunwayKind.Service ? ownDestinations(member) : member,
      source: RunwayValueSource.Member,
    },
  ]);
  return { value, hosting: root.hosting, entries };
}
