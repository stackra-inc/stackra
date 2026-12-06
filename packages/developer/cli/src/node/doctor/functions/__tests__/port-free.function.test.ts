/**
 * Stackra file contract:
 * Purpose: unit tests of `portFree` (STA-2794): a port is busy when anything listens on it, on the wildcard address or
 *          on one loopback address only (macOS lets a wildcard bind succeed beside a listener on 127.0.0.1 or ::1, so
 *          the wildcard bind alone missed it); an address this machine lacks is skipped; a free port is free.
 * Boundary: test only; listening sockets of this process on random local ports, closed after each case, plus fake
 *           binds; nothing else is opened or changed.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); STA-1952 spec FR-019; STA-2794.
 */
import { createServer, type Server } from "node:net";

import { describe, expect, it } from "@stackra/testing";

import { portFree } from "#node/doctor/functions/port-free.function";
import type { PortBind } from "#node/doctor/types/port-bind.type";

/** Listens on a random port of `host` (the wildcard when `undefined`); `undefined` when the machine lacks it. */
function listen(host: string | undefined): Promise<{ server: Server; port: number } | undefined> {
  return new Promise((resolve) => {
    const server = createServer();
    server.once("error", () => resolve(undefined));
    server.listen({ port: 0, host }, () => {
      const address = server.address();
      resolve(
        typeof address === "object" && address !== null
          ? { server, port: address.port }
          : undefined,
      );
    });
  });
}

/** Closes a listener the test opened. */
const close = (server: Server): Promise<void> =>
  new Promise((resolve) => {
    server.close(() => resolve());
  });

/** A fake bind where only ::1 is taken. */
const onlyV6LoopbackBusy = async (_port: number, host: string | undefined): Promise<PortBind> =>
  host === "::1" ? "busy" : "free";

describe("portFree", () => {
  it("tries the wildcard, then 127.0.0.1, then ::1, and stops at the first busy address", async () => {
    const tried: (string | undefined)[] = [];
    const onlyV4LoopbackBusy = async (
      _port: number,
      host: string | undefined,
    ): Promise<PortBind> => {
      tried.push(host);
      return host === "127.0.0.1" ? "busy" : "free";
    };
    expect(await portFree(3710, onlyV4LoopbackBusy)).toBe(false);
    expect(tried).toEqual([undefined, "127.0.0.1"]);

    expect(await portFree(3710, onlyV6LoopbackBusy)).toBe(false);
  });

  it("skips a loopback address the machine lacks and is free when every other bind is", async () => {
    const tried: (string | undefined)[] = [];
    const noIpv6 = async (_port: number, host: string | undefined): Promise<PortBind> => {
      tried.push(host);
      return host === "::1" ? "absent" : "free";
    };
    expect(await portFree(3710, noIpv6)).toBe(true);
    expect(tried).toEqual([undefined, "127.0.0.1", "::1"]);
  });

  it("sees a real listener bound only to 127.0.0.1, and the port is free again once it closes", async () => {
    const held = await listen("127.0.0.1");
    expect(held).toBeDefined();
    if (held === undefined) return;
    try {
      expect(await portFree(held.port)).toBe(false);
    } finally {
      await close(held.server);
    }
    expect(await portFree(held.port)).toBe(true);
  });

  it("sees a real listener bound only to ::1 when the machine has IPv6", async () => {
    const held = await listen("::1");
    // A machine without IPv6 cannot hold ::1; the fake-bind case above covers the skip.
    if (held === undefined) return;
    try {
      expect(await portFree(held.port)).toBe(false);
    } finally {
      await close(held.server);
    }
  });

  it("sees a real listener on the wildcard address", async () => {
    const held = await listen(undefined);
    expect(held).toBeDefined();
    if (held === undefined) return;
    try {
      expect(await portFree(held.port)).toBe(false);
    } finally {
      await close(held.server);
    }
  });
});
