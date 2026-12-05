/**
 * Stackra file contract:
 * Purpose: `ComposeImage`, the record `stackra runway compose build` writes to `.stackra/deploy/compose/image.json`
 *          and the render reads: the app image's tag, its image id (what the Compose file pins), the engine version
 *          and target it was built with, and when.
 * Boundary: type only; references and dates, no secret.
 * Runtime: node
 * Governing contract: the 2026-12-04 loop 1 plan, step 10; STA-2910 (a deploy pins and verifies the image).
 */

/** The last image built for the Compose target. */
export type ComposeImage = {
  /** The local tag (`stackra-<project>:<content hash>`). */
  readonly reference: string;
  /** The image id (`sha256:<64 hex>`), pinned by the Compose file. */
  readonly id: string;
  /** The engine version the image was built with. */
  readonly engine: string;
  /** The engine's Linux target (`linux_arm64`, `linux_amd64`). */
  readonly target: string;
  /** When it was built, as an ISO 8601 time. */
  readonly builtAt: string;
  /**
   * One image per service member, each hosting that member alone (`encore build docker --services <member>`), so each
   * runs in its own process with its own database connection, scheduler and queue worker (STA-3273). `reference` and
   * `id` above are the first member's, which the migrate one-off runs.
   */
  readonly services?: Readonly<Record<string, { readonly reference: string; readonly id: string }>>;
};
