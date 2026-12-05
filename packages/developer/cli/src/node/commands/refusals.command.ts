/**
 * Stackra file contract:
 * Purpose: `RefusalsCommand`, `stackra refusals [--check]`: writes gen's published refusal catalogue from
 *          `REFUSAL_CATALOGUE` (the `refusals.json` shipped in `@stackra/gen` and the docs page
 *          `apps/docs/src/docs/build/refusals.mdx`); `--check` instead reports each stale or missing file as a failed
 *          checklist row (the findings are the `--json` data) and exits 1, as `stackra validate --repository` does.
 * Boundary: writes only those two files, and only in the framework repository (where the gen package lives). In any
 *           other repository it writes nothing: a write exits 1 and says so, and `--check` reports "not applicable" and
 *           exits 0 (with `--json`, `{ applicable: false }`), never "current".
 * Runtime: node
 * Governing contract: ADR 0282 (decision 3: the repository scripts are CLI commands); ADR 0506; STA-3294 question 8
 *                     (the published refusal catalogue).
 */
import { existsSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { Command, Option, type CommandIo } from "@stackra/console";

import { reportFindings } from "#node/functions/report-findings.function";
import { workspaceRoot } from "#node/functions/workspace-root.function";
import { REFUSAL_OUTPUTS } from "#node/refusals/constants/refusal-outputs.constant";
import { refusalCatalogueFindings } from "#node/refusals/functions/refusal-catalogue-findings.function";
import { refusalOutputs } from "#node/refusals/functions/refusal-outputs.function";

/** Writes the refusal catalogue's JSON and docs page, or checks them for drift. */
export class RefusalsCommand extends Command({
  name: "refusals",
  description:
    "Write gen's refusal catalogue (refusals.json and the docs page), or --check them for drift",
  bin: true,
}) {
  /** Report drift instead of writing. */
  @Option({ description: "Fail when the committed catalogue drifted, instead of writing it" })
  check = false;

  /** Checks the committed files, or writes both from the catalogue; outside the framework repository, neither. */
  async handle(io: CommandIo): Promise<number> {
    const root = workspaceRoot(io.cwd);
    // Only the framework repository holds the gen package and the docs app these files belong to. Elsewhere there is
    // nothing to check (never "current", which would claim a check that did not run) and nothing to write.
    if (!existsSync(join(root, REFUSAL_OUTPUTS.gen, "package.json"))) {
      if (this.check) {
        if (io.json) io.output.json({ applicable: false, findings: [] });
        else
          io.output.info(
            `not applicable: no ${REFUSAL_OUTPUTS.gen} here, so there is no refusal catalogue to check`,
          );
        return 0;
      }
      io.output.error(
        `no ${REFUSAL_OUTPUTS.gen} here: run this in the Stackra framework repository`,
      );
      return 1;
    }
    if (this.check)
      return reportFindings(io, refusalCatalogueFindings(root), "the refusal catalogue is current");
    const files = refusalOutputs();
    for (const { path, text } of files) writeFileSync(join(root, path), text);
    io.output.success(`wrote ${files.map((file) => file.path).join(" and ")}`);
    return 0;
  }
}
