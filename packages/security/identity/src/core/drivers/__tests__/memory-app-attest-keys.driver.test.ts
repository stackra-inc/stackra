/**
 * Stackra file contract:
 * Purpose: unit tests of `MemoryAppAttestKeysDriver` (STA-3682): a kept key is read back, and its counter only moves up.
 * Boundary: test only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; STA-3682.
 */
import { describe, expect, it } from "@stackra/testing";

import { AppAttestKeys } from "#contracts/ports/app-attest-keys.port";
import { MemoryAppAttestKeysDriver } from "#core/drivers/memory-app-attest-keys.driver";

describe("MemoryAppAttestKeysDriver", () => {
  it("keeps a key and moves its counter only upwards", async () => {
    const keys = new MemoryAppAttestKeysDriver();
    expect(keys).toBeInstanceOf(AppAttestKeys);
    const at = new Date();
    await keys.put({
      keyId: "k1",
      publicKeyInfo: "QUJD",
      counter: 0,
      environment: "production",
      lastUsedAt: at,
    });
    expect(await keys.advance("k1", 1, at)).toBe(true);
    expect(await keys.advance("k1", 1, at)).toBe(false);
    expect(await keys.advance("unknown", 5, at)).toBe(false);
    expect((await keys.get("k1"))?.counter).toBe(1);
  });
});
