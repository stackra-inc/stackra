/**
 * Stackra file contract:
 * Purpose: `rootScripts(files)`, the script names of a new app's root `package.json`, so `stackra create` runs a step
 *          (`format`, `doctor`) and names it in its next steps only when the app it made has it.
 * Boundary: pure; an absent or unreadable `package.json` has no scripts.
 * Runtime: node
 * Governing contract: STA-1952 spec FR-010 to FR-013; STA-2877 plan items A13 and A33.
 */

const decoder = new TextDecoder();

/**
 * The root scripts' names.
 *
 * @param files - the app's files by POSIX path, as `starterFiles` returns them.
 * @example
 * rootScripts(files).has("format"); // true for a starter whose package.json has `"format": "oxfmt --write ."`
 */
export function rootScripts(files: ReadonlyMap<string, Uint8Array>): ReadonlySet<string> {
  const bytes = files.get("package.json");
  if (bytes === undefined) return new Set();
  try {
    const scripts = (JSON.parse(decoder.decode(bytes)) as { scripts?: unknown }).scripts;
    return typeof scripts === "object" && scripts !== null
      ? new Set(Object.keys(scripts))
      : new Set();
  } catch {
    // A starter whose package.json does not parse fails at the install, which names the file; here it has no scripts.
    return new Set();
  }
}
