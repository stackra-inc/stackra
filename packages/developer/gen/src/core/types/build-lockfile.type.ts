/**
 * Stackra file contract:
 * Purpose: `BuildLockfile`, what `planBuildLockfile` returns: the build folder's `pnpm-lock.yaml` document (a subset of
 *          the workspace lockfile: one importer, `.`, and every package its production dependencies reach), the
 *          direct dependencies at their locked versions (the build folder's `package.json` writes them), the
 *          overrides and patches the frozen install checks, and the refusals.
 * Boundary: type only; the document is a plain object the exporter serialises as YAML.
 * Runtime: isomorphic
 * Governing contract: ADR 0352 (gen is Runway's build step); the 2026-12-04 loop 1 plan, step 10; STA-3273 (H3).
 */
import type { GenError } from "#core/types/gen-error.type";

/** The build folder's lockfile, planned. */
export interface BuildLockfile {
  /** The lockfile document; absent when refused. */
  readonly document?: Readonly<Record<string, unknown>>;
  /** Each direct production dependency and its locked version, sorted by name. */
  readonly dependencies: Readonly<Record<string, string>>;
  /** The workspace's overrides at their resolved versions, for the build folder's `pnpm-workspace.yaml`. */
  readonly overrides?: Readonly<Record<string, string>>;
  /** Each patch the subset keeps and its file's path, for the build folder's `pnpm-workspace.yaml` and copy. */
  readonly patches: Readonly<Record<string, string>>;
  /** Each local tarball package to copy: its path in the build folder (`tarballs/<file>`) and its path from the root. */
  readonly tarballs: Readonly<Record<string, string>>;
  /** The optional peers (test and build tools) the subset left out, sorted; reported by the exporter. */
  readonly droppedPeers?: readonly string[];
  /** The refusals; nothing is written when there is one. */
  readonly errors: readonly GenError[];
}
