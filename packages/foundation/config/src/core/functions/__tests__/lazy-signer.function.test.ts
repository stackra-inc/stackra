/**
 * Stackra file contract:
 * Purpose: unit tests of `lazySigner`: nothing loads until the first call, concurrent first calls share one load, every
 *          later `sign` and `publicKey` goes to the same delegate, and a failed load is dropped so the next call loads
 *          again.
 * Boundary: test only; real `MemorySignerDriver` key pairs made in process, no container.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0269 (tests import @stackra/testing); ADR 0416; STA-3542.
 */
import { MemorySignerDriver, verifySignature } from "@stackra/contracts";
import { describe, expect, it } from "@stackra/testing";

import { lazySigner } from "#core/functions/lazy-signer.function";

/** What the tests sign. */
const MESSAGE = new TextEncoder().encode("lazy signer");

describe("lazySigner", () => {
  it("loads once, on first use, and sends every call to that delegate", async () => {
    let loads = 0;
    const signer = lazySigner(() => {
      loads += 1;
      return MemorySignerDriver.generate("lazy");
    });
    expect(loads).toBe(0);

    const [signature, key] = await Promise.all([signer.sign(MESSAGE), signer.publicKey()]);
    await expect(verifySignature(key, MESSAGE, signature)).resolves.toBe(true);
    expect(await signer.publicKey()).toEqual(key);
    expect(loads).toBe(1);
  });

  it("drops a failed load, so the next call loads again", async () => {
    let loads = 0;
    const signer = lazySigner(() => {
      loads += 1;
      return loads === 1
        ? Promise.reject(new RangeError("not yet"))
        : MemorySignerDriver.generate("lazy");
    });

    await expect(signer.sign(MESSAGE)).rejects.toThrow("not yet");
    await expect(signer.publicKey()).resolves.toMatchObject({ keyId: "lazy" });
    expect(loads).toBe(2);
  });
});
