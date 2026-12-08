/**
 * Stackra file contract:
 * Purpose: `DoctorWorkspace`, what `doctorNeeds` reads about a workspace: its package.json files, root scripts, root
 *          runway and its members' dev ports, and the root package.json itself, whose `engines` and `packageManager`
 *          say which node and pnpm the workspace needs (STA-3777). `readDoctorWorkspace` fills it from disk;
 *          `stackra create` can fill it from a starter before writing.
 * Boundary: type only.
 * Runtime: node
 * Governing contract: STA-1952 spec FR-015; STA-3777 (the root manifest's engine versions).
 */

/** A workspace as the doctor sees it. */
export type DoctorWorkspace = {
  /** The root's and each member's package.json, as parsed. */
  readonly manifests: readonly unknown[];

  /** The root package.json scripts. */
  readonly scripts: Readonly<Record<string, unknown>>;

  /** The root runway.yaml, as parsed, when there is one. */
  readonly runway?: unknown;

  /** Each member's `environments.dev.port` from its runway.yaml. */
  readonly devPorts: readonly number[];

  /**
   * The root package.json, as parsed, even when `manifests` leaves it out (`stackra dev` in one member): its `engines`
   * and `packageManager` are the node and pnpm versions the doctor checks when mise is not installed. Absent when
   * the workspace has no root package.json; the doctor then asks nothing of either version.
   */
  readonly rootManifest?: unknown;
};
