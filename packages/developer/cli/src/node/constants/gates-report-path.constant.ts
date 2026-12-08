/**
 * Stackra file contract:
 * Purpose: `GATES_REPORT_PATH`, where `stackra gates` writes its report, relative to the workspace root:
 *          `.stackra/gates.json`, next to gen's output, so it is never committed (an app's `.gitignore` lists
 *          `.stackra/`) and a runner and publish find it at one path.
 * Boundary: data only.
 * Runtime: node
 * Governing contract: ADR 0294 (decision 10: `.stackra/` is generated, never committed); STA-3633.
 */

/** The gate report, workspace-relative with `/` separators. */
export const GATES_REPORT_PATH = ".stackra/gates.json";
