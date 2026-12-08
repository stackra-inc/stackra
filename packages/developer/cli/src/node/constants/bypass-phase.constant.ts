/**
 * Stackra file contract:
 * Purpose: `BYPASS_PHASE`, the `bypass` phase of `stackra check` (S10 of STA-3633): no app code imports a module on the
 *          Stackra-owned `BYPASS_IMPORTS` list (Hono, Drizzle, Better Auth, Express, raw HeroUI, vendor SDKs). One
 *          `bypass-import` finding per import, at its line, naming what the app uses instead.
 * Boundary: runs in an app made by `stackra create` only: in the Stackra core repository the packages are where the
 *           vendors are wrapped, so the phase is skipped there (never a pass that checked nothing). Reads the app's
 *           `apps/` and `services/` source (`appSourceFiles`), only the affected files with `--affected`. A phase with
 *           no app code to read is skipped too. It has no fix: the code has to move behind a Stackra port.
 * Runtime: node
 * Governing contract: ADR 0142 (vendors sit behind ports and drivers); ADR 0282 (decision 3); STA-3633 (S10).
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { appSourceFiles } from "#node/functions/app-source-files.function";
import { bypassImportFindings } from "#node/functions/bypass-import-findings.function";
import { checkoutKind } from "#node/functions/checkout-kind.function";
import type { CheckPhase } from "#node/types/check-phase.type";

/** The `bypass` phase. */
export const BYPASS_PHASE: CheckPhase = {
  name: "bypass",
  tool: "stackra",
  adr: "0142",
  async run({ root, files }) {
    if (checkoutKind(root) === "core") return { findings: [], skipped: "the core repository" };
    const all = appSourceFiles(root);
    if (all.length === 0) return { findings: [], skipped: "no app code" };
    // `--affected`: only the changed files; none changed is a pass over nothing new, as the lint phase treats it.
    const affected = files === undefined ? undefined : new Set(files);
    const sources = affected === undefined ? all : all.filter((file) => affected.has(file));
    return {
      findings: sources.flatMap((file) =>
        bypassImportFindings(file, readFileSync(join(root, file), "utf8"), BYPASS_PHASE),
      ),
    };
  },
};
