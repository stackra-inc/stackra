/**
 * Stackra file contract:
 * Purpose: `deliverGuard(root, check, out)`, how `stackra agents sync` puts the agent guard in a repository: the
 *          package's `assets/hooks/guard.mjs` copied byte for byte to `.agents/hooks/guard.mjs`, the path the Claude
 *          Code hook and the OpenCode plugin run. A copy, not a path into node_modules, because the hook must run
 *          before any install (a fresh clone has no node_modules, and a hook whose file is missing blocks every call)
 *          and because the guard refuses an agent's write under `.agents/hooks/` but not under node_modules.
 *          - The asset is delivered only when its SHA-256 is `GUARD_SHA256`: a guard changed inside an installed
 *            package is reported as broken, never copied.
 *          - The copy is written when missing, and replaced only when it is a guard the kit shipped before
 *            (`SHIPPED_GUARD_SHA256`); any other file there is a conflict, never overwritten, so a stricter guard an
 *            app made is not loosened.
 *          - With `check` it writes nothing: a missing, older or changed copy is drift or a conflict, and either fails
 *            `stackra agents check`.
 *          - A symbolic link at `.agents/`, `.agents/hooks/` or the guard's path, or anything but a file at the
 *            guard's path, is a conflict, and nothing is written through or over it.
 * Boundary: reads the asset and the copy; writes only `.agents/hooks/guard.mjs`. Records the outcome in `out`.
 * Runtime: node
 * Governing contract: Stackra ADR 0293 (the agent permission tiers); loop 1 step 6 (STA-3268: the guard has one
 *                     source in core and reaches an app through agents sync; it fails closed; review M2 and L2).
 */
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

import { GUARD_SHA256 } from "#core/constants/guard-sha256.constant";
import { GUARD_TARGET } from "#core/constants/guard-target.constant";
import { SHIPPED_GUARD_SHA256 } from "#core/constants/shipped-guard-sha256.constant";
import type { AgentProjection } from "#core/types/agent-projection.type";
import { kitAssetPath } from "#node/functions/kit-asset-path.function";
import { refuseLinks } from "#node/functions/refuse-links.function";

/** The hex SHA-256 of some bytes. */
const sha256 = (bytes: Buffer): string => createHash("sha256").update(bytes).digest("hex");

/**
 * Delivers the agent guard into `root`, or with `check` reports how the copy differs.
 *
 * @param root - the repository's root.
 * @param check - write nothing; report drift and conflicts.
 * @param out - the run's record, appended to.
 * @example
 * deliverGuard("/app", false, out); // out.written holds ".agents/hooks/guard.mjs" on a first run
 */
export function deliverGuard(root: string, check: boolean, out: AgentProjection): void {
  let asset: Buffer;
  try {
    asset = readFileSync(kitAssetPath("hooks/guard.mjs"));
  } catch (error) {
    out.broken.push((error as Error).message);
    return;
  }
  if (sha256(asset) !== GUARD_SHA256) {
    out.broken.push(
      `@stackra/agents assets/hooks/guard.mjs is not the guard this release ships (SHA-256 ${GUARD_SHA256}); reinstall the package`,
    );
    return;
  }
  // Nothing is written through a link: not at `.agents/`, not at `.agents/hooks/`, not at the guard itself (M2).
  if (refuseLinks(root, [".agents", ".agents/hooks", GUARD_TARGET], out)) return;
  const path = join(root, GUARD_TARGET);
  const stat = statSync(path, { throwIfNoEntry: false });
  if (stat !== undefined && !stat.isFile()) {
    out.conflict.push(
      `${GUARD_TARGET}: not a file where the kit's guard belongs; remove it and run stackra agents sync`,
    );
    return;
  }
  const current = stat === undefined ? undefined : readFileSync(path);
  if (current?.equals(asset)) {
    out.ok += 1;
    return;
  }
  if (current !== undefined && !SHIPPED_GUARD_SHA256.includes(sha256(current))) {
    out.conflict.push(
      `${GUARD_TARGET}: differs from every guard the kit shipped; restore it from @stackra/agents (the owner decides)`,
    );
    return;
  }
  if (check) {
    out.drift.push(`${GUARD_TARGET}: ${current === undefined ? "missing" : "an older guard"}`);
    return;
  }
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, asset);
  out.written.push(GUARD_TARGET);
}
