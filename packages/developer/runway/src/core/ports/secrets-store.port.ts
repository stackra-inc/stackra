/**
 * Stackra file contract:
 * Purpose: the `SecretsStore` port (STA-3858): the Cloudflare Secrets Store as Runway fills it from the vault: list a
 *          store's secret NAMES, and create a secret only when the name is absent.
 * Boundary: an abstract class that is its own token. Create only: no method updates, deletes or reads a value back
 *           (the store never answers one), so a value the owner set by hand is never overwritten. The value passed to
 *           `create` goes only into the request. Drivers: `cloudflare-api` and `memory` in `@stackra/runway/node`.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (decision 8: Worker secrets through the Secrets Store); ADR 0525 (amendment of
 *                     2026-12-09); ADR 0173; ADR 0263; STA-3858.
 */
import { Port } from "@stackra/contracts";

/** The Secrets Store, create only. */
export abstract class SecretsStore extends Port {
  /** The driver's name (`cloudflare-api`, `memory`). */
  abstract readonly driver: string;

  /** The secret names in the store `storeId`. */
  abstract names(storeId: string): Promise<readonly string[]>;

  /**
   * Creates `name` = `value` in the store, scoped to Workers, when it is absent; answers `exists`, changing nothing,
   * when it is there.
   */
  abstract create(storeId: string, name: string, value: string): Promise<"created" | "exists">;
}
