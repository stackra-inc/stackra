/**
 * Stackra file contract:
 * Purpose: `runtimeBannerFilter()`, a fresh `ToolOutputFilter` for one output stream of a service's `stackra dev` run:
 *          it drops the service runtime's own start banner (its "server running" line, its dashboard and MCP address
 *          lines, and its "new release available" notice with its update line, whose fix contradicts the version
 *          `mise.toml` pins) and the blank lines that follow a dropped line, and it prints Stackra's own line with the
 *          API address in place of the runtime's API line. A release notice "with security updates" is not dropped but
 *          reworded as Stackra's own line, so the developer still learns of it (review L5). A line the runtime opens
 *          with its own name as a prefix (its progress lines, `Building … application graph...`, and any failure it
 *          prints the same way) is kept but rewritten: the prefix becomes `stackra dev:` and the runtime's name in
 *          the rest becomes "service runtime", so progress and failures stay visible and name only Stackra (the
 *          owner's ruling; a recorded run of 1.58.10 prints eight such lines on every start). Every other line
 *          comes back exactly as it came.
 * Boundary: pure apart from its own state (whether the last printed line was part of the banner). Matches whole lines
 *           only, with terminal colour codes ignored, against the format strings of the pinned runtime (1.58.10), so a
 *           log or error line that merely mentions an address passes. A banner line the runtime changes in a later
 *           release passes untouched rather than being guessed at; `stackra dev --verbose` shows the raw output.
 * Runtime: node
 * Governing contract: plan item A48 (2026-12-04 amendment, step C); ADR 0295 (decision 5).
 */
import { stripVTControlCharacters } from "node:util";

import type { ToolOutputFilter } from "#node/types/tool-output-filter.type";

/**
 * The runtime's banner lines that are dropped, as its format strings print them (whitespace-trimmed). Internal
 * patterns: they name the runtime because its own text does; nothing here is printed.
 */
const DROPPED: readonly RegExp[] = [
  /^Encore development server running!$/,
  /^Development Dashboard URL:\s+\S+$/,
  /^MCP SSE URL:\s+\S+$/,
  /^New Encore release available: \S+ \(you have \S+\)$/,
  /^Update with: encore version update$/,
];

/** The runtime's release notice that carries security fixes; Stackra rewords it instead of dropping it. */
const SECURITY_LINE =
  /^New Encore release available with security updates: (\S+) \(you have (\S+)\)$/;

/**
 * The runtime's own prefix on its progress and failure lines, after any leading spaces and terminal codes (ESC, built
 * from its code so the source holds no control character).
 */
const PREFIXED = new RegExp(`^(\\s*(?:${String.fromCodePoint(0x1b)}\\[[0-9;]*m)*)encore:`);

/** The runtime's name inside a prefixed line; lower-case package names such as `encore.dev` are left as they are. */
const NAME = /\bEncore\b/g;

/** The runtime's API line; its address is the one Stackra's own line repeats. */
const API_LINE = /^Your API is running at:\s+(\S+)$/;

/**
 * A filter for one stream of a service's dev run.
 *
 * @example
 * const filter = runtimeBannerFilter();
 * filter("  Your API is running at:     http://127.0.0.1:4000");
 * // "stackra dev: the API is running at http://127.0.0.1:4000"
 * filter("  Development Dashboard URL:  http://127.0.0.1:9400/app"); // undefined
 * filter("12:00:01 INF request handled"); // "12:00:01 INF request handled"
 */
export function runtimeBannerFilter(): ToolOutputFilter {
  // True from a dropped or replaced banner line until the next line with text: the blank lines the banner spaces its
  // block with go too, so the run does not show an empty gap where the banner was.
  let inBanner = false;
  return (line) => {
    const text = stripVTControlCharacters(line).trim();
    if (text === "") return inBanner ? undefined : line;
    const api = API_LINE.exec(text);
    if (api !== null) {
      inBanner = true;
      return `stackra dev: the API is running at ${api[1]}`;
    }
    const security = SECURITY_LINE.exec(text);
    if (security !== null) {
      inBanner = true;
      // The update command the runtime names would break the version mise.toml pins: upgrading Stackra moves the pin.
      return `stackra dev: the service runtime has a security release (${security[1]}, you have ${security[2]}): upgrade Stackra to take it`;
    }
    if (DROPPED.some((pattern) => pattern.test(text))) {
      inBanner = true;
      return undefined;
    }
    inBanner = false;
    // A prefixed line is rewritten, never dropped: the developer still sees the progress or the failure it reports.
    return PREFIXED.test(line)
      ? line.replace(PREFIXED, "$1stackra dev:").replaceAll(NAME, "service runtime")
      : line;
  };
}
