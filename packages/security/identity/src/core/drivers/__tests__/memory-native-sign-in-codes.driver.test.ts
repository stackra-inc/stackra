/**
 * Stackra file contract:
 * Purpose: unit tests of `MemoryNativeSignInCodesDriver` (STA-3684): it is a `NativeSignInCodes`; an unknown hash
 *          answers nothing; the first claim answers the code with no `usedAt`; every later claim answers the first
 *          claim's time, so the service sees the replay.
 * Boundary: test only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; STA-3684.
 */
import { describe, expect, it } from "@stackra/testing";

import { NativeSignInCodes } from "#contracts/ports/native-sign-in-codes.port";
import { MemoryNativeSignInCodesDriver } from "#core/drivers/memory-native-sign-in-codes.driver";

const CODE = {
  codeHash: "h1",
  challenge: "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM",
  session: { user: { id: "usr_01j9z3k4m5n6p7q8r9s0t1v2w3" }, sid: "ses_1" },
  expiresAt: new Date(Date.now() + 60_000),
} as const;

describe("MemoryNativeSignInCodesDriver", () => {
  it("claims a code once and answers the first claim's time after that", async () => {
    const codes = new MemoryNativeSignInCodesDriver();
    expect(codes).toBeInstanceOf(NativeSignInCodes);
    // reason: the session user's other fields do not matter to the store
    await codes.put(CODE as never);
    expect(await codes.claim("unknown", new Date())).toBeUndefined();
    const first = new Date("2026-12-08T09:00:00Z");
    expect((await codes.claim("h1", first))?.usedAt).toBeUndefined();
    expect((await codes.claim("h1", new Date("2026-12-08T09:00:05Z")))?.usedAt).toEqual(first);
  });
});
