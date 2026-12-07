/**
 * Stackra file contract:
 * Purpose: `lazySigner`, the lazy delegate the `ephemeral` and `secret` `Signer` drivers share: it makes the
 *          @stackra/contracts `MemorySignerDriver` they delegate to on first use, once, and sends every `sign` and
 *          `publicKey` call to that one delegate.
 * Boundary: internal to the package (no barrel export). A rejected load is dropped rather than kept, so the next call
 *           loads again: a `secret` driver whose secret was missing or bad reads it again once it is fixed, and a
 *           failed `ephemeral` key generation is retried instead of failing every signature for the life of the
 *           process. Concurrent first calls share one load.
 * Runtime: isomorphic
 * Governing contract: ADR 0416; ADR 0263 (drivers); STA-3542.
 */
import type { MemorySignerDriver, Signer } from "@stackra/contracts";

/**
 * The `sign` and `publicKey` of the delegate `load` makes, loaded on first use and again only after a failed load.
 *
 * @param load - makes the delegate: generates a key pair, or reads and imports a secret.
 * @example
 * private readonly delegate = lazySigner(() => MemorySignerDriver.generate("ephemeral"));
 * const signature = await this.delegate.sign(bytes);
 */
export function lazySigner(
  load: () => Promise<MemorySignerDriver>,
): Pick<Signer, "sign" | "publicKey"> {
  let delegate: Promise<MemorySignerDriver> | undefined;
  const loaded = (): Promise<MemorySignerDriver> => {
    delegate ??= load().catch((error: unknown) => {
      // a failed load is never kept, so the next call loads again
      delegate = undefined;
      throw error;
    });
    return delegate;
  };
  return {
    sign: async (message) => (await loaded()).sign(message),
    publicKey: async () => (await loaded()).publicKey(),
  };
}
