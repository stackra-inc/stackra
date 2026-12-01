/**
 * Stackra file contract:
 * Purpose: `checkLane(context)`, ADR 0120 decision 4: a PR with `feat` commits reaches a spec (or a task of one)
 *          through the branch key or its commits' keys; otherwise new behaviour skipped the lite or full lane.
 * Boundary: pure.
 * Runtime: isomorphic
 * Governing contract: ADR 0120 (decision 4); STA-2941 (ported from Figentra Flow 0.11.0).
 */
import { DEFAULT_SPECS_DIR } from "#core/constants/default-specs-dir.constant";
import type { KeyScheme } from "#core/types/key-scheme.type";

/**
 * The lane problem of feat commits that reach no spec.
 *
 * @param context - the PR's commit messages and branch, the existing spec and task keys, and the key scheme.
 * @returns one problem when no feat commit reaches a spec.
 * @example
 * checkLane({ commits: ["feat: x"], branch: "figentra/sta-1-x", specKeys: new Set(["sta-1"]), scheme }); // []
 */
export function checkLane(context: {
  readonly commits: readonly string[];
  readonly branch: string;
  readonly specKeys: ReadonlySet<string>;
  readonly taskKeys?: ReadonlySet<string>;
  readonly scheme: KeyScheme;
  readonly specsDir?: string;
}): string[] {
  const {
    commits,
    branch,
    specKeys,
    taskKeys = new Set(),
    scheme,
    specsDir = DEFAULT_SPECS_DIR,
  } = context;
  const feats = commits.filter((c) => /^feat(\(|!|:)/.test(c));
  if (feats.length === 0) return [];
  const keys = new Set([branch, ...feats].flatMap(scheme.keys));
  if ([...keys].some((k) => specKeys.has(k) || taskKeys.has(k))) return [];
  return [
    `lane: ${feats.length} feat commit(s), but neither the branch nor their Refs keys (${[...keys].map(scheme.display).join(", ") || "none"}) reach a spec in ${specsDir} — new behaviour takes the lite or full lane; use chore/fix/docs for the others`,
  ];
}
