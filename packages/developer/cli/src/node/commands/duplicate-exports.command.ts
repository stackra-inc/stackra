/**
 * Stackra file contract:
 * Purpose: `DuplicateExportsCommand`, `stackra duplicate-exports`: the duplicate-export check of `pnpm validate` on
 *          its own. Each finding is a failed checklist row (the findings are the `--json` data), a warning names the
 *          `ALLOWED` entries that no longer match a duplicate, and any finding exits 1 (was
 *          `tools/scripts/duplicate-exports.mjs`). In an app made by `stackra create` it compares only the app's own
 *          packages: the core repository's `ALLOWED` and `PENDING` lists do not apply there, so neither their
 *          exemptions, their stale-entry findings nor the stale-`ALLOWED` warning appear (STA-3462, R4).
 * Boundary: reads the workspace sources; writes nothing.
 * Runtime: node
 * Governing contract: ADR 0305; stackra-224 (STA-1382); ADR 0282 (decision 3); ADR 0506; STA-1966; STA-3462.
 */
import { Command, type CommandIo } from "@stackra/console";

import { ALLOWED } from "#node/duplicate-exports/constants/allowed.constant";
import { PENDING } from "#node/duplicate-exports/constants/pending.constant";
import { duplicateExportFindings } from "#node/duplicate-exports/functions/duplicate-export-findings.function";
import { staleAllowListEntries } from "#node/duplicate-exports/functions/stale-allow-list-entries.function";
import { checkoutKind } from "#node/functions/checkout-kind.function";
import { reportFindings } from "#node/functions/report-findings.function";
import { workspaceRoot } from "#node/functions/workspace-root.function";

/** Fails when one exported name is declared in two packages. */
export class DuplicateExportsCommand extends Command({
  name: "duplicate-exports",
  description: "Fail when one exported name is declared in two packages' src/",
  bin: true,
}) {
  /** Reports the duplicated names, then (in the core repository) the stale allow-list entries. */
  async handle(io: CommandIo): Promise<number> {
    const root = workspaceRoot(io.cwd);
    const kind = checkoutKind(root);
    const code = reportFindings(
      io,
      duplicateExportFindings(root, ALLOWED, PENDING, kind),
      "no exported name is declared twice",
    );
    // ALLOWED lists the core repository's packages; in an app every entry would read as stale.
    if (kind === "app") return code;
    const stale = staleAllowListEntries(root, ALLOWED, {});
    if (stale.length > 0)
      io.output.warn(`no longer duplicated, remove from ALLOWED: ${stale.join(", ")}`);
    return code;
  }
}
