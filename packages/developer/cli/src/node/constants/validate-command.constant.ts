/**
 * Stackra file contract:
 * Purpose: `VALIDATE_COMMAND`, `stackra validate`: the check phases a product calls `validate` (config, structure, docs,
 *          catalogues; the spec phase left with the spec gate on 2026-12-04), and with `--repository` the repository-shape gate `pnpm validate` runs (was
 *          `tools/scripts/validate-repository.mjs`): the config, layout (ADR 0526), catalogue and structure checks of @stackra/repo-checks,
 *          the runtime refusal catalogue (every `Refusal` code has a row on the error-code page, STA-3950),
 *          the package cycles, the Expo native dependencies, the duplicate exports, the `any` ratchet, the reviewed
 *          row-security declarations (`t.platformTable`, `t.reviewedPolicy`, `t.systemAccess`, `schema.systemFunction`;
 *          ADR 0239 amendment) and the
 *          architecture map drift, the Python placement (ADR 0492 decision 7), the package entity lists (STA-1793), the lang
 *          catalogue exports (STA-1798), the launch files' drift from the runways (STA-2081) and the
 *          session settings (ADR 0495 decision 3, STA-1699), the test markers against the flaky-test quarantine list and
 *          the shared-box test rules (ADR 0182 decision 4, STA-2842). `--repository` prints the findings as `<dir>: <finding>` and a count and exits 1,
 *          or prints nothing; it reports `{ findings: [{ dir, text }], skipped: [text], workerDrivers: [row] }`
 *          (`context.report`, the `--json` data; `workerDrivers` is the Workers driver closure report,
 *          `WorkerDriverClosureRow`, STA-3921). In an app made by `stackra create` the core repository's own rules (the duplicate-export
 *          lists, the architecture map, the test-marker review without the app's own list) do not apply:
 *          `coreScopedFindings` runs what fits the app (a committed `.only` is still a finding) and returns a note
 *          per skipped rule, printed as `note: <text>` and listed under `skipped` (STA-3462, R4).
 * Boundary: reads the checkout and runs `pnpm -r list`; notices (an unbuilt runway package, a skipped rule) go to
 *           `io.err`.
 * Runtime: node
 * Governing contract: ADR 0129; ADR 0492 (decision 7); ADR 0495 (decision 3); ADR 0022; ADR 0282 (decision 3); ADR 0182 (decision 4); ADR 0506 (`--json` data); STA-2883 FR-005; STA-1373; STA-1544; stackra-224; stackra-229; STA-3462.
 */
import {
  catalogueFindings,
  configFindings,
  layoutFindings,
  readRepoContext,
  refusalCatalogueFindings,
  structureFindings,
} from "@stackra/repo-checks/node";
import type { WorkerDriverClosureRow } from "@stackra/repo-checks/node";

import { anyRatchetFindings } from "#node/any-ratchet/functions/any-ratchet-findings.function";
import { appNativeDependencyFindings } from "#node/app-native-deps/functions/app-native-dependency-findings.function";
import { packageCycleFindings } from "#node/cycles/functions/package-cycle-findings.function";
import { checkCommand } from "#node/functions/check-command.function";
import { checkoutKind } from "#node/functions/checkout-kind.function";
import { coreScopedFindings } from "#node/functions/core-scoped-findings.function";
import { workspaceRoot } from "#node/functions/workspace-root.function";
import { launchConfigFindings } from "#node/launch-config/functions/launch-config-findings.function";
import { langAssetsFindings } from "#node/lang-assets/functions/lang-assets-findings.function";
import { packageEntitiesFindings } from "#node/package-entities/functions/package-entities-findings.function";
import { pythonPlacementFindings } from "#node/python-placement/functions/python-placement-findings.function";
import { rowSecurityDeclarationFindings } from "#node/row-security-declarations/functions/row-security-declaration-findings.function";
import { sessionSettingFindings } from "#node/session-settings/functions/session-setting-findings.function";
import { sharedBoxFindings } from "#node/test-markers/functions/shared-box-findings.function";
import { testFiles } from "#node/test-markers/functions/test-files.function";
import type { CliCommand } from "#node/types/cli-command.type";

/** The check phases `validate` runs without `--repository`. */
const CHECK = checkCommand(
  "validate",
  "Check the repository's shape (config, structure, docs, catalogues); --repository runs the repo gate",
  { only: ["config", "structure", "docs", "catalogues"] },
);

/** The `stackra validate` command. */
export const VALIDATE_COMMAND: CliCommand = {
  ...CHECK,
  usage: `${CHECK.usage} [--repository]`,
  options: { ...CHECK.options, repository: { type: "boolean" } },
  async run(context) {
    if (context.values["repository"] !== true) return CHECK.run(context);
    const { cwd, io } = context;
    const root = workspaceRoot(cwd);
    const repo = readRepoContext(root);
    const tests = testFiles(root);
    // The duplicate exports, the architecture map and the test markers depend on core or app (STA-3462, R4).
    const scoped = coreScopedFindings(root, checkoutKind(root), tests);
    // The Workers driver closure report the structure phase judged, for the `--json` data (STA-3921, STA-3922).
    let workerDrivers: readonly WorkerDriverClosureRow[] = [];
    const findings = [
      ...configFindings(repo),
      ...layoutFindings(repo),
      ...catalogueFindings(repo),
      ...refusalCatalogueFindings(repo),
      ...(await structureFindings(repo, {
        ci: Boolean(process.env["CI"]),
        warn: (text) => io.err(`${text}\n`),
        workerDrivers: (rows) => {
          workerDrivers = rows;
        },
      })),
      ...packageCycleFindings(root),
      ...appNativeDependencyFindings(root),
      ...scoped.findings,
      ...anyRatchetFindings(root),
      ...rowSecurityDeclarationFindings(root),
      ...pythonPlacementFindings(root),
      ...packageEntitiesFindings(root),
      ...langAssetsFindings(root),
      ...launchConfigFindings(root),
      ...sessionSettingFindings(root),
      ...sharedBoxFindings(root, tests),
    ];
    context.report?.({
      findings: findings.map(({ dir, text }) => ({ dir: dir || ".", text })),
      skipped: scoped.skipped,
      workerDrivers,
    });
    // A skipped rule is a note, never a finding: the gate says what it left out of an app and why.
    for (const text of scoped.skipped) io.err(`note: ${text}\n`);
    for (const { dir, text } of findings) io.err(`${dir || "."}: ${text}\n`);
    if (findings.length > 0) {
      io.err(`\n${findings.length} finding(s).\n`);
      return 1;
    }
    return 0;
  },
};
