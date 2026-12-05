/**
 * Stackra file contract:
 * Purpose: `CONFIG_PHASE`, phase 1 of `stackra check`: config files are JSON, JSONC or YAML where their reader needs, repo
 *          YAML parses and uses block style, and `.gitignore` ignores `.stackra/*` (`configFindings`); and the app's
 *          generated CI workflow is what `stackra gen` renders from the root runway (`ciWorkflowFindings`, STA-3278:
 *          a stale file or an invalid `ci` block fails, fixable by `stackra gen`; a hand-written file only warns), so
 *          `stackra validate` catches a hand edit before CI does. The root runway's removed `providers.encore` block
 *          (V13) is not repeated here: `parseRunway` reports it.
 * Boundary: reads files only; needs no install.
 * Runtime: node
 * Governing contract: the YAML standard (STA-299); ADR 0295 (decision 5); plan item V13 (owner ruling 2026-12-04);
 *                     ADR 0352 (amendment 2026-12-05: the generated CI is drift-checked).
 */
import { configFindings, readRepoContext, toFinding } from "@stackra/repo-checks/node";

import { ciWorkflowFindings } from "#node/ci-workflow/functions/ci-workflow-findings.function";
import { toolFinding } from "#node/functions/tool-finding.function";
import type { CheckPhase } from "#node/types/check-phase.type";

/** The `config` phase. */
export const CONFIG_PHASE: CheckPhase = {
  name: "config",
  tool: "repo-checks",
  adr: null,
  async run({ root }) {
    return {
      findings: [
        ...configFindings(readRepoContext(root)).map((raw) => toFinding("config", raw)),
        // A stale workflow is fixable: `stackra gen` (or `stackra check --fix`, through the gen phase) rewrites it.
        ...ciWorkflowFindings(root).map(({ path, rule, message, severity }) =>
          toolFinding(CONFIG_PHASE, {
            rule,
            path,
            message,
            severity,
            fixable: rule === "ci-workflow-stale",
            tool: "runway",
          }),
        ),
      ],
    };
  },
};
