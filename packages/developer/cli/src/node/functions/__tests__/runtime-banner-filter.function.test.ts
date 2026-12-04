/**
 * Stackra file contract:
 * Purpose: unit tests of `runtimeBannerFilter`: on the start of a real run of the pinned runtime (recorded
 *          2026-12-04, `RUNTIME_BANNER`) it drops the banner, its dashboard and MCP lines and the blank lines around
 *          them, prints Stackra's API line with the runtime's address in place of the runtime's own, and passes the
 *          runtime's progress lines as they are (owner-accepted for now), so only those name the runtime; it drops
 *          the plain update notice; every log and error line (recorded and written), blank lines between
 *          them and a line that only resembles the banner come back exactly as written; colour codes do not hide a
 *          banner line; each call makes a filter with its own state; a release notice with security updates is
 *          reworded as Stackra's own line, never dropped (review L5).
 * Boundary: test only; pure, no process is started.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); plan item A48 (2026-12-04 amendment, step C); review L4.
 */
import { describe, expect, it } from "@stackra/testing";

import { runtimeBannerFilter } from "#node/functions/runtime-banner-filter.function";
import { RUNTIME_BANNER } from "#node/functions/__tests__/runtime-banner.fixture";
import { RUNTIME_LOGS } from "#node/functions/__tests__/runtime-logs.fixture";

/** The recorded progress lines and the blank line after them, which pass as they are (owner-accepted for now). */
const PROGRESS = RUNTIME_BANNER.slice(
  0,
  RUNTIME_BANNER.indexOf("  Encore development server running!"),
);

/** Stackra's line for the recorded run's API address. */
const API = "stackra dev: the API is running at http://127.0.0.1:4987";

/** What a fresh filter prints for `text`, line by line, as `filterLines` would write it. */
function run(text: string): string {
  const filter = runtimeBannerFilter();
  return text
    .split("\n")
    .map(filter)
    .filter((line): line is string => line !== undefined)
    .join("\n");
}

describe("runtimeBannerFilter", () => {
  it("replaces the recorded banner with Stackra's API line and names the runtime only in its progress lines", () => {
    const printed = run(RUNTIME_BANNER);
    expect(printed).toBe(`${PROGRESS}${API}`);
    // The progress lines are left as the runtime prints them for now; the banner itself names the runtime nowhere.
    expect(
      PROGRESS.split("\n")
        .filter(Boolean)
        .every((line) => line.startsWith("encore: ")),
    ).toBe(true);
    expect(printed.slice(PROGRESS.length)).not.toMatch(/encore/i);
    expect(printed).not.toContain("9400");
    expect(printed).not.toContain("9900");
    expect(printed).not.toContain("Dashboard");
  });

  it("passes every log and error line after the banner exactly as written", () => {
    expect(run(`${RUNTIME_BANNER}${RUNTIME_LOGS}`)).toBe(`${PROGRESS}${API}\n${RUNTIME_LOGS}`);
    expect(run(RUNTIME_LOGS)).toBe(RUNTIME_LOGS);
  });

  it("sees through colour codes, and keeps a coloured line it does not drop as it came", () => {
    const filter = runtimeBannerFilter();
    expect(filter("\u001b[1m  Encore development server running!\u001b[0m")).toBeUndefined();
    expect(
      filter("  Development Dashboard URL:  \u001b[36mhttp://127.0.0.1:9400/app\u001b[0m"),
    ).toBe(undefined);
    expect(filter("\u001b[31mERR\u001b[0m boom")).toBe("\u001b[31mERR\u001b[0m boom");
  });

  it("gives each run its own state", () => {
    const first = runtimeBannerFilter();
    expect(first("  Encore development server running!")).toBeUndefined();
    // A new filter has seen no banner yet, so a blank line is kept.
    expect(runtimeBannerFilter()("")).toBe("");
  });

  it("rewords a release notice with security updates instead of dropping it", () => {
    const filter = runtimeBannerFilter();
    expect(
      filter("  New Encore release available with security updates: v1.59.1 (you have v1.58.10)"),
    ).toBe(
      "stackra dev: the service runtime has a security release (v1.59.1, you have v1.58.10): upgrade Stackra to take it",
    );
    // Its update line, which would break the pinned version, still goes.
    expect(filter("  Update with: encore version update")).toBeUndefined();
  });
});
