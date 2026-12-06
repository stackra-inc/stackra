/**
 * Stackra file contract:
 * Purpose: unit tests of `queuesBindingOf`: every row of the shared fixture `queues-binding-cases.tsv` (which gen's
 *          mirror in `workerQueuesOf` reads too) gives its binding: the prefix plus the SCREAMING_SNAKE topic, camel
 *          case split, an override by topic winning, and an Object prototype name never read as an override; a topic
 *          with no letter or digit is refused.
 * Boundary: test only; the fixture is plain tab separated text, so gen reads the same rows without importing this
 *           package (and the repository keeps no stray JSON).
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0542 (decision 4).
 */
import { readFileSync } from "node:fs";

import { describe, expect, it } from "@stackra/testing";

import { queuesBindingOf } from "#core/functions/queues-binding-of.function";

/** The fixture's rows: topic, settings and the expected binding. */
const CASES = readFileSync(new URL("queues-binding-cases.tsv", import.meta.url), "utf8")
  .split("\n")
  .filter((line) => line.trim() !== "" && !line.startsWith("#"))
  .slice(1)
  .map((line) => {
    const [topic = "", bindingPrefix = "", overrides = "-", binding = ""] = line.split("\t");
    const bindings = Object.fromEntries(
      overrides === "-"
        ? []
        : overrides.split(",").map((pair) => pair.split("=") as [string, string]),
    );
    return { topic, settings: { bindingPrefix, bindings }, binding };
  });

describe("queuesBindingOf", () => {
  it("reads a non-empty fixture", () => {
    expect(CASES.length).toBeGreaterThan(5);
  });

  it.each(CASES)("names $topic $binding", ({ topic, settings, binding }) => {
    expect(queuesBindingOf(topic, settings)).toBe(binding);
  });

  it("refuses a topic with no letter or digit", () => {
    expect(() => queuesBindingOf("..", { bindingPrefix: "QUEUE_", bindings: {} })).toThrow(
      RangeError,
    );
  });
});
