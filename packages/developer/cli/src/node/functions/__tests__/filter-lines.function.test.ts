/**
 * Stackra file contract:
 * Purpose: unit tests of `filterLines`: a line split across chunks reaches the filter whole, several lines in one
 *          chunk each reach it, `\r\n` endings survive, a dropped line writes nothing while a replaced one writes the
 *          replacement, a partial line waiting past the idle time is written unfiltered (a prompt), and `end()` puts
 *          the last unfinished line through the filter.
 * Boundary: test only; pure apart from vitest's fake timers.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); plan item A48 (2026-12-04 amendment, step C).
 */
import { afterEach, describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { filterLines } from "#node/functions/filter-lines.function";

/** A collecting writer and a filter that drops `drop`, upper-cases `shout` and keeps the rest. */
function setup() {
  let text = "";
  const seen: string[] = [];
  const lines = filterLines(
    (chunk) => {
      text += chunk;
    },
    (line) => {
      seen.push(line);
      if (line === "drop") return undefined;
      return line === "shout" ? "SHOUT" : line;
    },
    50,
  );
  return { lines, seen, written: () => text };
}

afterEach(() => {
  vi.useRealTimers();
});

describe("filterLines", () => {
  it("hands the filter whole lines however the chunks fall, and writes what it keeps", () => {
    const { lines, seen, written } = setup();
    lines.push("ke");
    lines.push("ep\ndr");
    lines.push("op\nshout\r\nlast");
    lines.end();
    expect(seen).toEqual(["keep", "drop", "shout", "last"]);
    expect(written()).toBe("keep\nSHOUT\r\nlast");
  });

  it("writes a partial line that waits past the idle time as it is, so a prompt shows", () => {
    vi.useFakeTimers();
    const { lines, seen, written } = setup();
    lines.push("Continue? [y/N] ");
    expect(written()).toBe("");
    vi.advanceTimersByTime(50);
    expect(written()).toBe("Continue? [y/N] ");
    // Written unfiltered, and not again at the end.
    expect(seen).toEqual([]);
    lines.end();
    expect(written()).toBe("Continue? [y/N] ");
  });

  it("keeps a partial line that completes before the idle time for the filter", () => {
    vi.useFakeTimers();
    const { lines, written } = setup();
    lines.push("dr");
    vi.advanceTimersByTime(40);
    lines.push("op\n");
    vi.advanceTimersByTime(100);
    expect(written()).toBe("");
  });
});
