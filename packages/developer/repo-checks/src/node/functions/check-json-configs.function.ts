/**
 * Stackra file contract:
 * Purpose: `checkJsonConfigs(paths)`, every *.json path not on `MUST_STAY_JSON` (its reader takes comments, so at least
 *          .jsonc) and every *.jsonc path not on `MUST_STAY_JSONC` (repo-owned config is YAML). In a repository that
 *          ships a starter (`stackra.starter.yaml` at the root), a file under `starter/<profile>/` is an overlay source
 *          that `stackra create` writes at the path after that prefix, so it is held to that target path's rule.
 * Boundary: pure: paths only.
 * Runtime: node
 * Governing contract: the YAML standard (STA-299); ADR 0515 (decision 5, the starter's overlays); loop 1 amendment of
 *                     2026-12-04, item A29 (overlay sources need no `.overlay` rename).
 */
import { MUST_STAY_JSON } from "#node/constants/must-stay-json.constant";
import { MUST_STAY_JSONC } from "#node/constants/must-stay-jsonc.constant";

/** The starter manifest `stackra create` reads; only a repository that has it holds overlay sources. */
const STARTER_MANIFEST = "stackra.starter.yaml";

/** `starter/<profile>/<target>`: an overlay source and the target path it is written to. */
const OVERLAY_SOURCE = /^starter\/[^/]+\/(.+)$/;

/**
 * The JSON-versus-JSONC-versus-YAML findings for `paths`.
 *
 * @param paths - repository-relative paths.
 * @example
 * checkJsonConfigs(["tools/x.json"]); // one finding
 */
export function checkJsonConfigs(paths: readonly string[]): string[] {
  const starter = paths.includes(STARTER_MANIFEST);
  const out: string[] = [];
  for (const p of paths) {
    // An overlay source has to keep its target's name (a `.claude/settings.json` source is JSON because its target
    // is), so the rule is the target's; the finding still names the source, the file a person edits.
    const rule = (starter && OVERLAY_SOURCE.exec(p)?.[1]) || p;
    if (rule.endsWith(".json") && !MUST_STAY_JSON.some(([re]) => re.test(rule)))
      out.push(
        `${p}: convert to .yaml (or .jsonc if its reader has no YAML support), or add it to MUST_STAY_JSON with the reason`,
      );
    else if (rule.endsWith(".jsonc") && !MUST_STAY_JSONC.some(([re]) => re.test(rule)))
      out.push(
        `${p}: convert to .yaml, or add it to MUST_STAY_JSONC naming the reader without YAML support`,
      );
  }
  return out;
}
