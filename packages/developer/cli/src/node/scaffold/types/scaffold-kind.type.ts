/**
 * Stackra file contract:
 * Purpose: `ScaffoldKind`, one member kind the scaffold renders from `tools/scaffold/templates`: its template folder,
 *          its destination, the flags it takes, the runtimes it starts with, the workspace glob that covers it and
 *          the build targets `--targets` may choose (STA-3664).
 * Boundary: type only.
 * Runtime: node
 * Governing contract: ADR 0126 (member shapes and scaffold templates); ADR 0294; ADR 0453 (decision 11); STA-3470 (the
 *                     workspace glob); ADR 0249 (decision 1: `--targets web,pwa,desktop`); STA-3664; ADR 0436
 *                     (decision 2: a product UI package's entries, STA-3669).
 */
import type { ScaffoldEntry } from "#node/scaffold/types/scaffold-entry.type";
import type { ScaffoldTargets } from "#node/scaffold/types/scaffold-targets.type";

/** One scaffold kind. */
export type ScaffoldKind = {
  /** The template folder under `tools/scaffold/templates`. */
  readonly tpl: string;

  /** The destination relative to the target repo root, from the name and the category. */
  readonly dest: (name: string, category?: string) => string;

  /** True when the kind needs `--category`. */
  readonly category?: boolean;

  /** The category a kind that needs one takes when `--category` is not given; without it the flag is required. */
  readonly defaultCategory?: string;

  /**
   * The kind's own entry set (a product UI package's `console`, `landing`, `native`): `--entries` picks from it, all by
   * default, and each picked entry adds its template folder, its `./<entry>` export, its runtime and dependencies.
   */
  readonly entries?: Readonly<Record<string, ScaffoldEntry>>;

  /** True when the kind takes `--data`. */
  readonly data?: boolean;

  /** The `stackra.runtimes` it starts with. */
  readonly runtimes: readonly string[];

  /** The dev port range a new member takes its port from. */
  readonly ports?: readonly [number, number];

  /** True when the name may not hold a hyphen (an Android package segment). */
  readonly noHyphen?: boolean;

  /**
   * The `pnpm-workspace.yaml` glob that takes the destination in, added to `packages` when no glob there covers the
   * new member (an app made by `stackra create` lists no `apps/*`, STA-3470).
   */
  readonly workspace: string;

  /**
   * The build targets the kind takes with `--targets` (`stackra new app:console <name> --targets web,pwa,desktop`,
   * ADR 0249); absent for a kind that has none to choose (a package, a docs site, a mobile app whose template builds
   * iOS and Android), which refuses the flag (STA-3664).
   */
  readonly targets?: ScaffoldTargets;
};
