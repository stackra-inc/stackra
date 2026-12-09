/**
 * Stackra file contract:
 * Purpose: `checkLegacyRequestIdHeaders(path, text, version)`, the guard of the one request id header (ADR 0147
 *          amendment of 2026-12-09): a member source that names a legacy request id header (`x-figentra-request-id`)
 *          is a finding, except the `@stackra/contracts` constant every reader goes through and a test, until the
 *          sunset release (0.38.0); from the sunset on, every naming is a finding, so the old name is read nowhere.
 * Boundary: pure, text only: a line of code that names the header counts; a comment line (`//`, `/*`, `*`) does not,
 *           so a file contract may still say what the old name was. `version` is the repository's Stackra release (the
 *           `@stackra/contracts` version it builds or installs); unknown, only the before-sunset rule applies.
 * Runtime: node
 * Governing contract: ADR 0147 (amendment of 2026-12-09: one correlation id, the legacy names for one release);
 *                     STA-3949.
 */
import { LEGACY_REQUEST_ID_HEADERS } from "#node/constants/legacy-request-id-headers.constant";

/** A comment line: what a file contract or a doc comment says is not a read. */
const COMMENT = /^\s*(?:\/\/|\/\*|\*)/;

/** `major.minor.patch` as numbers; a pre-release counts as its release. */
function parts(version: string): readonly number[] {
  return (version.split("-", 1)[0] ?? "").split(".").map((part) => Number(part) || 0);
}

/** Whether `version` is at or past `sunset`. */
function reached(version: string, sunset: string): boolean {
  const [a = 0, b = 0, c = 0] = parts(version);
  const [x = 0, y = 0, z = 0] = parts(sunset);
  return a !== x ? a > x : b !== y ? b > y : c >= z;
}

/**
 * The legacy request id header findings of one member source file.
 *
 * @param path - repository-relative, used in the findings.
 * @param text - the file's contents.
 * @param version - the repository's Stackra release, when known.
 * @example
 * checkLegacyRequestIdHeaders("packages/x/src/core/a.ts", 'headers.get("x-figentra-request-id")', "0.37.0"); // one finding
 */
export function checkLegacyRequestIdHeaders(
  path: string,
  text: string,
  version?: string,
): string[] {
  const { names, sunset, allowed } = LEGACY_REQUEST_ID_HEADERS;
  const past = version !== undefined && reached(version, sunset);
  if (!past && (allowed.includes(path) || path.includes("/__tests__/"))) return [];
  const lines = text.split("\n");
  const findings: string[] = [];
  for (const [index, line] of lines.entries())
    for (const name of names)
      if (!COMMENT.test(line) && line.toLowerCase().includes(name))
        findings.push(
          past
            ? `${path}:${index + 1}: reads the legacy request id header \`${name}\`, removed in ${sunset}: read \`x-request-id\` (REQUEST_ID_HEADER) only (ADR 0147 amendment of 2026-12-09)`
            : `${path}:${index + 1}: names the legacy request id header \`${name}\`: read \`requestIdOf\` or \`REQUEST_ID_HEADER\` from @stackra/contracts; only LEGACY_REQUEST_ID_HEADERS names it until ${sunset} (ADR 0147 amendment of 2026-12-09)`,
        );
  return findings;
}
