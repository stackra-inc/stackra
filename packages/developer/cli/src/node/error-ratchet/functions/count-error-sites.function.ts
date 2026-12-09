/**
 * Stackra file contract:
 * Purpose: `countErrorSites(root)`, the error-ratchet counts of the workspace at `root`: oxlint runs once over every
 *          workspace member with only the ratchet rules on (the house plugin loaded from its source, as the base
 *          preset loads it), and its JSON diagnostics are tallied per member (`tallyErrorSites`).
 * Boundary: writes one oxlint config under the OS temp directory and removes it; starts the workspace's oxlint
 *           (`node_modules/.bin/oxlint`, else `oxlint` on the PATH) with `-f json`. Returns `undefined` when the house
 *           plugin's source or oxlint is missing (an app made by `stackra create`), so the caller can skip with a
 *           note. Every built-in category is off, so only the ratchet rules report; nested configs are not read, so
 *           a member's own config cannot turn a ratchet rule off. A run oxlint could not finish (no JSON) is reported
 *           by the caller as one finding, never as a zero count.
 * Runtime: node
 * Governing contract: ADR 0232 (enforcement amendment of 2026-12-09); ADR 0421 (lint from source in this repository);
 *                     STA-3950.
 */
import { existsSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { ERROR_RATCHET_RULES } from "#node/error-ratchet/constants/error-ratchet-rules.constant";
import { tallyErrorSites } from "#node/error-ratchet/functions/tally-error-sites.function";
import type { ErrorRatchetCount } from "#node/error-ratchet/types/error-ratchet-count.type";
import { readManifestMembers } from "#node/functions/read-workspace-members.function";
import { runCaptured } from "#node/functions/run-captured.function";

/** The house plugin's loader inside the Stackra repository (the base preset's `jsPlugins` entry). */
const PLUGIN = "packages/tooling/oxlint/src/plugins/stackra.mjs";

/**
 * Counts each ratchet rule's sites per workspace member.
 *
 * @param root - the workspace root.
 * @returns the counts; `{ failed }` when oxlint ran but printed no JSON; `undefined` when the plugin or oxlint is
 *          not installed.
 * @example
 * const result = await countErrorSites(root);
 * if (result !== undefined && "counts" in result) result.counts["no-raw-throw"]?.["packages/runtime/queue"];
 */
export async function countErrorSites(root: string): Promise<ErrorRatchetCount | undefined> {
  if (!existsSync(join(root, PLUGIN))) return undefined;
  const local = join(root, "node_modules", ".bin", "oxlint");
  const oxlint = existsSync(local) ? local : "oxlint";
  const dirs = readManifestMembers(root)
    .map((member) => member.dir)
    .filter((dir) => dir !== "");
  const temp = mkdtempSync(join(tmpdir(), "stackra-error-ratchet-"));
  try {
    const config = join(temp, "error-ratchet.oxlintrc.json");
    writeFileSync(
      config,
      JSON.stringify({
        plugins: [],
        jsPlugins: [join(root, PLUGIN)],
        categories: {
          correctness: "off",
          suspicious: "off",
          pedantic: "off",
          perf: "off",
          style: "off",
          restriction: "off",
          nursery: "off",
        },
        rules: Object.fromEntries(ERROR_RATCHET_RULES.map((rule) => [rule.oxlint, "error"])),
        ignorePatterns: [
          "**/node_modules/**",
          "**/dist/**",
          "**/coverage/**",
          "**/.turbo/**",
          "**/.cache/**",
          "**/*.d.ts",
        ],
      }),
    );
    const output = await runCaptured(
      oxlint,
      ["-c", config, "--disable-nested-config", "-f", "json", ...dirs],
      root,
    );
    if (output === undefined) return undefined;
    let diagnostics: readonly { readonly code?: string; readonly filename?: string }[];
    try {
      diagnostics =
        (JSON.parse(output.stdout) as { readonly diagnostics?: typeof diagnostics }).diagnostics ??
        [];
    } catch (error) {
      // The failure is the caller's finding; the first line of oxlint's own output says why.
      const reason = (output.stderr || output.stdout).split("\n")[0] ?? "";
      return {
        failed: `oxlint exited ${output.code} without JSON (${reason}; ${String(error)})`,
      };
    }
    return { counts: tallyErrorSites(diagnostics, dirs, ERROR_RATCHET_RULES) };
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
}
