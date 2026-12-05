/**
 * Stackra file contract:
 * Purpose: `missingMiseTools(json)`, the tools `mise ls --current --json` lists as requested but not installed (moved from `tools/scripts/doctor.mjs`),
 *          never the engine: Stackra delivers its own pinned copy, so an engine still listed in an older `mise.toml` is
 *          not required (amendment 2026-12-04 loop 1, step 8), and so no row of it ever names the runtime's vendor
 *          (plan item A48).
 * Boundary: pure; parses output it is given.
 * Runtime: node
 * Governing contract: ADR 0027 (CLI tools pinned in mise); ADR 0121 (SDLC tooling roles); amendment 2026-12-04 loop 1,
 *                     step 8; plan item A48.
 */

/** A mise tool name that is the engine, under any backend (`encore`, `aqua:encoredev/encore`). */
const ENGINE_TOOL = /(?:^|[/:])encore$/;

/**
 * The names of the tools with an uninstalled version.
 *
 * @param json - the parsed `mise ls --current --json` output, or null.
 * @example
 * missingMiseTools({ uv: [{ installed: false }] }); // ["uv"]
 * missingMiseTools({ "aqua:encoredev/encore": [{ installed: false }] }); // ["service runtime"]
 */
export function missingMiseTools(
  json: Readonly<Record<string, readonly { readonly installed?: boolean }[]>> | null | undefined,
): string[] {
  return Object.entries(json ?? {})
    .filter(([name, versions]) => !ENGINE_TOOL.test(name) && versions.some((v) => !v.installed))
    .map(([name]) => name);
}
