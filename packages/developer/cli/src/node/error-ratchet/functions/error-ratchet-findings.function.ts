/**
 * Stackra file contract:
 * Purpose: `errorRatchetFindings(counts, baseline, previous?)`, the error-ratchet findings: a member above its baseline
 *          for a rule (a new raw throw or silent catch), a member below it (the baseline must come down with the fix,
 *          so it only ever shrinks), and, when the baseline on the target branch is known, any entry raised above it.
 * Boundary: pure. A member or rule missing from the baseline has a baseline of zero. The findings name the member
 *           directory, so `stackra validate` prints them as `<dir>: <text>`.
 * Runtime: node
 * Governing contract: ADR 0232 (enforcement amendment of 2026-12-09); STA-3950; STA-3959.
 */
import { ERROR_RATCHET_BASELINE_FILE } from "#node/error-ratchet/constants/error-ratchet-baseline-file.constant";
import { ERROR_RATCHET_RULES } from "#node/error-ratchet/constants/error-ratchet-rules.constant";
import type { ErrorRatchetCounts } from "#node/error-ratchet/types/error-ratchet-counts.type";
import type { ErrorRatchetRule } from "#node/error-ratchet/types/error-ratchet-rule.type";
import { sorted } from "#node/functions/sorted.function";
import type { DirFinding } from "#node/types/dir-finding.type";

/**
 * One finding per member and rule that is off its baseline, plus one per raised entry.
 *
 * @param counts - the sites found now.
 * @param baseline - the committed baseline.
 * @param previous - the baseline on the target branch, when it could be read; a raise above it is a finding.
 * @param rules - the rules to judge; the ratchet's own by default, tests pass their own.
 * @example
 * errorRatchetFindings({ "no-raw-throw": { "packages/a/b": 3 } }, { "no-raw-throw": { "packages/a/b": 2 } });
 * // [{ dir: "packages/a/b", text: "no-raw-throw: 3 sites, above the baseline of 2 …" }]
 */
export function errorRatchetFindings(
  counts: ErrorRatchetCounts,
  baseline: ErrorRatchetCounts,
  previous?: ErrorRatchetCounts,
  rules: readonly ErrorRatchetRule[] = ERROR_RATCHET_RULES,
): DirFinding[] {
  const findings: DirFinding[] = [];
  for (const rule of rules) {
    const found = counts[rule.name] ?? {};
    const allowed = baseline[rule.name] ?? {};
    for (const dir of sorted(new Set([...Object.keys(found), ...Object.keys(allowed)]))) {
      const count = found[dir] ?? 0;
      const limit = allowed[dir] ?? 0;
      if (count > limit)
        findings.push({
          dir,
          text: `${rule.name}: ${count} sites, above the baseline of ${limit} in ${ERROR_RATCHET_BASELINE_FILE}: ${rule.fix}`,
        });
      else if (count < limit)
        findings.push({
          dir,
          text: `${rule.name}: ${count} sites, below the baseline of ${limit}: run \`stackra error-ratchet --write\` to lower it (the baseline only shrinks)`,
        });
      const before = previous?.[rule.name]?.[dir] ?? 0;
      if (previous !== undefined && limit > before)
        findings.push({
          dir,
          text: `${rule.name}: the baseline was raised from ${before} to ${limit}; it may only shrink: fix the new sites instead`,
        });
    }
  }
  return findings;
}
