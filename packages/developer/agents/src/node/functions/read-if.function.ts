/**
 * Stackra file contract:
 * Purpose: `readIf(path)`, a file's text, or `""` when it does not exist or is not a file.
 * Boundary: reads one file.
 * Runtime: node
 * Governing contract: STA-2941.
 */
import { existsSync, readFileSync, statSync } from "node:fs";

/**
 * The file's text, or an empty string.
 *
 * @param path - an absolute path.
 * @returns the file's text, or `""`.
 * @example
 * readIf("/repo/.agents/specs/sta-1-x/plan.md"); // "" when there is no plan
 */
export function readIf(path: string): string {
  return existsSync(path) && statSync(path).isFile() ? readFileSync(path, "utf8") : "";
}
