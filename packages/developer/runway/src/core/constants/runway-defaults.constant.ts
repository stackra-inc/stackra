/**
 * Stackra file contract:
 * Purpose: `RUNWAY_DEFAULTS`, the one table of root runway defaults (plan item A42, as the owner directed on
 *          2026-12-04: a created app's root writes out all four environments and the main settings, marked must-have
 *          or recommended). The loader applies the rows with a value (`resolveRootRunway`), `stackra runway show
 *          --resolved` marks them `built-in` and `--diff` compares a file with them, and the published root schema
 *          carries the same values as its `default`s, held to this table by a test. A template that writes the
 *          defaults out can test its file against this table, so the two cannot drift.
 * Boundary: data only. Values are self-hosted and need no vendor account: services go to `compose` (owner ruling 2),
 *           never to the engine's cloud, which has no preset. `tier` equals `environmentSizesOf`'s own fallback, and
 *           `deploy.on`, `ttl` and `data` are not read by Runway's code yet, so those change nothing. Three dev
 *           values DO change what an app that omits them gets (behaviour change in 0.34.0): `lanes.portStep` is now
 *           100 where the readers fell back to 0 (so worktree ports move and the port check now covers lanes above
 *           0), and `infra.gateway.port` 4000 and `dashboard` 9400 are now reserved (a member on either port fails
 *           the port check). To keep the old behaviour, write `lanes: { portStep: 0 }` and move a member off 4000
 *           and 9400 (or set the gateway ports to the ones it really uses). An app's own facts (project, region,
 *           domain zone) have a level and no value. No engine block: it is removed in 0.34.0.
 * Runtime: isomorphic
 * Governing contract: ADR 0296; ADR 0170 (the environments); plan A42 (rulings 1 and 2 of 2026-12-04).
 */
import { DEFAULT_HOSTING_PRESET } from "#core/constants/default-hosting-preset.constant";
import { HOSTING_PRESETS } from "#core/constants/hosting-presets.constant";
import { DeployKind } from "#core/enums/deploy-kind.enum";
import { RunwayKeyLevel } from "#core/enums/runway-key-level.enum";
import type { RunwayDefault } from "#core/types/runway-default.type";

/** A row for each named environment. */
const each = (
  environments: readonly string[],
  path: readonly string[],
  level: RunwayKeyLevel,
  value?: unknown,
): RunwayDefault[] =>
  environments.map((name) => ({
    path: ["environments", name, ...path],
    level,
    ...(value === undefined ? {} : { value }),
  }));

/** The three environments a deploy reaches. */
const DEPLOYED = ["preview", "staging", "production"] as const;

/** Every root default and level, top keys first, then dev to production. */
export const RUNWAY_DEFAULTS: readonly RunwayDefault[] = Object.freeze([
  { path: ["version"], level: RunwayKeyLevel.Must },
  { path: ["project"], level: RunwayKeyLevel.Must },
  { path: ["product", "key"], level: RunwayKeyLevel.Recommended },
  // Self-hosting first (owner ruling 2); the engine's cloud is no preset (0.34.0).
  { path: ["hosting"], level: RunwayKeyLevel.Recommended, value: DEFAULT_HOSTING_PRESET },
  // The engine's local API and its dev dashboard, as `stackra dev` serves them.
  ...each(["dev"], ["infra", "gateway", "port"], RunwayKeyLevel.Recommended, 4000),
  ...each(["dev"], ["infra", "gateway", "dashboard"], RunwayKeyLevel.Recommended, 9400),
  // Worktree N adds N*100 to every member dev port; without a step two worktrees collide.
  ...each(["dev"], ["lanes", "portStep"], RunwayKeyLevel.Recommended, 100),
  // Where services ship; the hosting preset gives it to an environment with no `destinations` block.
  ...DEPLOYED.map((name) => ({
    path: ["environments", name, "destinations", "services"],
    level: RunwayKeyLevel.Must,
    value: HOSTING_PRESETS[DEFAULT_HOSTING_PRESET][DeployKind.Services],
    fromHosting: true as const,
  })),
  // The size each environment runs at: what `environmentSizesOf` already assumes when it is absent.
  ...each(["preview", "staging"], ["tier"], RunwayKeyLevel.Recommended, "staging"),
  ...each(["production"], ["tier"], RunwayKeyLevel.Recommended, "launch"),
  // What starts a deploy of each environment.
  ...each(["preview"], ["deploy", "on"], RunwayKeyLevel.Recommended, "pull-request"),
  ...each(["staging"], ["deploy", "on"], RunwayKeyLevel.Recommended, "merge-to-main"),
  ...each(["production"], ["deploy", "on"], RunwayKeyLevel.Recommended, "promote"),
  // A preview lives a week on synthetic data.
  ...each(["preview"], ["ttl"], RunwayKeyLevel.Recommended, "7d"),
  ...each(["preview"], ["data"], RunwayKeyLevel.Recommended, "synthetic"),
  // The app's own facts: where it lives and the zone it is served under. Never guessed.
  ...each(["staging", "production"], ["region"], RunwayKeyLevel.Recommended),
  ...each(DEPLOYED, ["domains", "zone"], RunwayKeyLevel.Recommended),
]);
