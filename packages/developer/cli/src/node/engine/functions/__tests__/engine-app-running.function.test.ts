/**
 * Stackra file contract:
 * Purpose: unit tests of `engineAppRunning` (review M1, re-review N1): this member's live session counts only when
 *          the gateway port it records is held by the engine daemon or a child of it; no live session of this member
 *          (a stale record, another repository's run on the same port), a daemon port as the gateway, a resident
 *          daemon with no app, no daemon, or the port held by another program does not count.
 * Boundary: test only; the session, the port listeners and the process parents are fakes, so no file, port or
 *           process of the machine is read.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); STA-3299 (review M1, re-review N1).
 */
import { describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import type { DevSession } from "#node/dev-session/types/dev-session.type";
import { engineAppRunning } from "#node/engine/functions/engine-app-running.function";

/** This member's live session on `gatewayPort`. */
const session =
  (gatewayPort = 4000) =>
  (): DevSession => ({
    version: 1,
    pid: 4242,
    cwd: "/repo-b/services/shop",
    startedAt: "2026-12-05T08:00:00.000Z",
    gatewayPort,
  });

/** A parent lookup that answers no daemon: every pid's parent is init. */
const noDaemonParent = () => "1";

/** A machine where `map` gives the pid holding each port. */
const listeners = (map: Record<number, string>) => vi.fn((port: number) => map[port]);

describe(engineAppRunning, () => {
  it("counts this member's live session when the daemon holds its gateway port", () => {
    const listener = listeners({ 9500: "100", 4010: "100" });
    expect(engineAppRunning("/m", { session: session(4010), listener, parent: () => "1" })).toBe(
      true,
    );
    expect(listener).toHaveBeenCalledWith(4010);
  });

  it("counts it when a child of the daemon holds the port", () => {
    const listener = listeners({ 9500: "100", 4000: "200" });
    expect(engineAppRunning("/m", { session: session(), listener, parent: () => "100" })).toBe(
      true,
    );
  });

  it("refuses without a live session of this member, even while another repository's app holds the port", () => {
    // Repo A's app is up on 4000 under the shared daemon; repo B has only a stale record, so no live session.
    const listener = listeners({ 9500: "100", 4000: "200" });
    expect(
      engineAppRunning("/repo-b/services/shop", {
        session: () => undefined,
        listener,
        parent: () => "100",
      }),
    ).toBe(false);
    expect(listener).not.toHaveBeenCalled();
  });

  it.each([9400, 9500, 9600, 9700, 9800, 9900])(
    "never accepts the daemon's own port %i as the gateway",
    (port) => {
      const listener = listeners({ 9500: "100", [port]: "100" });
      expect(engineAppRunning("/m", { session: session(port), listener, parent: () => "1" })).toBe(
        false,
      );
    },
  );

  it("refuses a resident daemon with no app, no daemon, or the port held by another program", () => {
    const parent = noDaemonParent;
    expect(
      engineAppRunning("/m", { session: session(), listener: listeners({ 9500: "100" }), parent }),
    ).toBe(false);
    expect(
      engineAppRunning("/m", { session: session(), listener: listeners({ 4000: "100" }), parent }),
    ).toBe(false);
    expect(
      engineAppRunning("/m", {
        session: session(),
        listener: listeners({ 9500: "100", 4000: "300" }),
        parent,
      }),
    ).toBe(false);
  });
});
