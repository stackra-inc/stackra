/**
 * Stackra file contract:
 * Purpose: `StarterOptions`, what `starterFiles` turns a starter into an app with: the profile, the names and the
 *          `@stackra/*` version, the registry (and, for a pre-release check, the packed tarballs that override it), and the paths a chosen surface
 *          brings beyond the profile (`include`, STA-3662).
 * Boundary: type only.
 * Runtime: node
 * Governing contract: ADR 0515; STA-1952 spec FR-006 and FR-007.
 */

/** The answers a starter is written with. */
export type StarterOptions = {
  /** The profile of `stackra.starter.yaml` to write. */
  readonly profile: string;

  /** The app's package name, kebab-case. */
  readonly name: string;

  /** The npm scope, `@kebab`. */
  readonly scope: string;

  /** The exact `@stackra/*` version catalog `stackra` is pinned to: the running CLI's. */
  readonly stackraVersion: string;

  /**
   * The Stackra registry origin the app installs from (`registryOrigin`: `--registry`, `STACKRA_REGISTRY`, the
   * default), ending in `/`. Written as the `@stackra` scope line of `.npmrc`, and every scope line the starter maps
   * to the default registry moves to it. Undefined keeps the default.
   */
  readonly registry?: string;

  /** Package name to a `file:` tarball spec, written as pnpm overrides. */
  readonly tarballs?: Readonly<Record<string, string>>;

  /**
   * Starter paths (POSIX globs, as the profile's `include`) the app takes on top of its profile's own, such as the
   * mobile app's assets and store listing when `stackra create --surfaces` adds a mobile app (STA-3662). The profile's
   * `exclude` does not apply to them; the never-written files (the manifest, the lock, `starter/`) stay out.
   */
  readonly include?: readonly string[];
};
