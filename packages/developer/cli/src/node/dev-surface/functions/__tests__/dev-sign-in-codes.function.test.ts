/**
 * Stackra file contract:
 * Purpose: unit tests of `devSignInCodes` and `consoleSignInUrl`: a code is exchanged once for a dev token, only from a
 *          loopback address and before it expires; a used, unknown or expired code and a remote caller are refused;
 *          under `--tunnel` or outside dev nothing is issued or exchanged; the console URL carries the code in its
 *          fragment, never its query.
 * Boundary: test only; the clock and the token minter are stand-ins.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0515 (decision 5: one-time code on loopback only, never under
 *                     `--tunnel`); the console line's `exchangeDevCode` (templates/console).
 */
import { describe, expect, it } from "@stackra/testing";

import { consoleSignInUrl } from "#node/dev-surface/functions/console-sign-in-url.function";
import { devSignInCodes } from "#node/dev-surface/functions/dev-sign-in-codes.function";

/** A minter that numbers its tokens, so a second mint is visible. */
function minter(): { readonly mint: () => Promise<string>; readonly count: () => number } {
  let minted = 0;
  return {
    mint: async () => `token-${(minted += 1)}`,
    count: () => minted,
  };
}

describe("devSignInCodes", () => {
  it("exchanges a code once, from loopback, for a dev token", async () => {
    const { mint, count } = minter();
    const codes = devSignInCodes({ mint, tunnel: false, dev: true });
    const code = codes.issue();
    expect(code).toMatch(/^[A-Za-z0-9_-]{32,}$/);
    expect(await codes.exchange(code, "127.0.0.1")).toEqual({ status: 200, token: "token-1" });
    // Single use: the second try is refused and mints nothing.
    expect(await codes.exchange(code, "127.0.0.1")).toMatchObject({ status: 403 });
    expect(count()).toBe(1);
  });

  it("accepts every loopback form and refuses any other caller without spending the code", async () => {
    const codes = devSignInCodes({ mint: minter().mint, tunnel: false, dev: true });
    const code = codes.issue();
    expect(await codes.exchange(code, "192.168.1.20")).toMatchObject({ status: 403 });
    expect(await codes.exchange(code, undefined)).toMatchObject({ status: 403 });
    expect(await codes.exchange(code, "::ffff:127.0.0.1")).toMatchObject({ status: 200 });
    expect(await codes.exchange(codes.issue(), "::1")).toMatchObject({ status: 200 });
  });

  it("refuses an unknown, a malformed and an expired code", async () => {
    let now = 1000;
    const codes = devSignInCodes({
      mint: minter().mint,
      tunnel: false,
      dev: true,
      now: () => now,
      ttlMs: 60_000,
    });
    expect(await codes.exchange("nope", "127.0.0.1")).toMatchObject({ status: 403 });
    expect(await codes.exchange(42, "127.0.0.1")).toMatchObject({ status: 400 });
    const code = codes.issue();
    now += 60_001;
    expect(await codes.exchange(code, "127.0.0.1")).toMatchObject({ status: 403 });
  });

  it("issues and exchanges nothing under --tunnel or outside dev, and mints nothing", async () => {
    for (const options of [
      { tunnel: true, dev: true },
      { tunnel: false, dev: false },
    ]) {
      const { mint, count } = minter();
      const codes = devSignInCodes({ mint, ...options });
      expect(codes.issue()).toBeUndefined();
      // Even a code from elsewhere is refused: the sign-in does not exist in this run.
      expect(await codes.exchange("a".repeat(43), "127.0.0.1")).toMatchObject({ status: 403 });
      expect(count()).toBe(0);
    }
  });
});

describe("consoleSignInUrl", () => {
  it("puts the code in the fragment, which the browser never sends", () => {
    expect(consoleSignInUrl("http://127.0.0.1:3710/", "abc")).toBe(
      "http://127.0.0.1:3710/#stackra-dev-code=abc",
    );
    expect(consoleSignInUrl("http://127.0.0.1:3710/", undefined)).toBe("http://127.0.0.1:3710/");
  });
});
