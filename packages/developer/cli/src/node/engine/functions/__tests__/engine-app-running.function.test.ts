/**
 * Stackra file contract:
 * Purpose: unit tests of `engineAppRunning` (review M1): a dev session counts only when the dev facts exist and the
 *          gateway port they name (4000 when they name none) is held by the engine daemon or a child of it; a resident
 *          daemon with no gateway listener, no facts file, no daemon, or a gateway port held by another program does
 *          not count.
 * Boundary: test only; the facts, the port listeners and the process parents are fakes, so no file, port or process of
 *           the machine is read.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); STA-3299 (review M1).
 */
import { describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { engineAppRunning } from "#node/engine/functions/engine-app-running.function";

/** Facts whose gateway is on `port`, or facts with no gateway when `port` is undefined. */
const facts = (port?: number) => () => ({
  infra: port === undefined ? {} : { gateway: { port, url: `http://localhost:${port}` } },
});

/** A machine where `listeners` maps ports to the pids holding them. */
const listeners = (map: Record<number, string>) => vi.fn((port: number) => map[port]);

describe(engineAppRunning, () => {
  it("counts a session when the daemon holds the facts' gateway port", () => {
    const listener = listeners({ 9500: "100", 4010: "100" });
    expect(engineAppRunning("/m", { facts: facts(4010), listener, parent: () => "1" })).toBe(true);
    expect(listener).toHaveBeenCalledWith(4010);
  });

  it("counts a session when a child of the daemon holds it, and uses 4000 without a gateway entry", () => {
    const listener = listeners({ 9500: "100", 4000: "200" });
    expect(engineAppRunning("/m", { facts: facts(), listener, parent: () => "100" })).toBe(true);
  });

  it("does not count a resident daemon with no app listening", () => {
    expect(
      engineAppRunning("/m", { facts: facts(4000), listener: listeners({ 9500: "100" }) }),
    ).toBe(false);
  });

  it("does not count the gateway port held by another program", () => {
    const listener = listeners({ 9500: "100", 4000: "300" });
    expect(engineAppRunning("/m", { facts: facts(4000), listener, parent: () => "1" })).toBe(false);
  });

  it("does not count anything without a facts file or without a daemon", () => {
    const listener = listeners({ 4000: "100" });
    expect(engineAppRunning("/m", { facts: () => undefined, listener })).toBe(false);
    expect(engineAppRunning("/m", { facts: facts(4000), listener })).toBe(false);
  });
});
