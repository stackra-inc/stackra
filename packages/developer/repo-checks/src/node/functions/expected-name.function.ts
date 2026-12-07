/**
 * Stackra file contract:
 * Purpose: `expectedName(dir)`, the npm name a member's placement implies: packages @stackra/<name>, apps @figentra/<dir>,
 *          services @figentra/service-<dir>, workers @figentra/worker-<dir>, Stackra's shell lines (templates/<name>)
 *          @stackra/stackra-<name>, the `stackra/<name>` line; a folder in `UNSCOPED_PACKAGES` its unscoped name
 *          (the `npm create` initializer).
 * Boundary: pure.
 * Runtime: node
 * Governing contract: ADR 0284 (workers); ADR 0461 (no `@stackra-pro` member here); ADR 0441 and 0481 (amended
 *                     2026-12-04: a line `<owner>/<name>` is the npm package `<scope>/<owner>-<name>`); ADR 0199
 *                     (amendment of 2026-11-27: `create-stackra`).
 */
import { UNSCOPED_PACKAGES } from "#node/constants/unscoped-packages.constant";

/**
 * The npm name the member at `dir` must carry, or null when its placement implies none.
 *
 * @param dir - repository-relative, forward slashes.
 * @example
 * expectedName("services/notes"); // "@figentra/service-notes"
 */
export function expectedName(dir: string): string | null {
  const unscoped = UNSCOPED_PACKAGES[dir];
  if (unscoped !== undefined) return unscoped;
  const base = dir.split("/").at(-1) ?? "";
  if (dir.startsWith("apps/")) return `@figentra/${base}`;
  if (dir.startsWith("services/")) return `@figentra/service-${base}`;
  if (dir.startsWith("workers/")) return `@figentra/worker-${base}`;
  // ADR 0481 (amended 2026-12-04): templates/console is the line stackra/console, published as @stackra/stackra-console.
  if (dir.startsWith("templates/")) return `@stackra/stackra-${base}`;
  if (dir.startsWith("packages/tooling/")) return `@stackra/${base}-config`;
  if (dir.startsWith("packages/")) return `@stackra/${base}`;
  return null;
}
