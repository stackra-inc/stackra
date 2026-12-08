/**
 * Stackra file contract:
 * Purpose: `StoreAccessProbe`, the port `checkStoreInvite` asks whether an invite's account can release one app.
 * Boundary: a port; this package never calls a store (its AGENTS rules). The adapter lives with the store clients
 *           (the store-account Connection classes of STA-3666's key half) and is built for one scope's call: it signs
 *           with that scope's own publishing key only. `granted` must prove release rights, not read access: for Play,
 *           a track update inside an edit that is validated and then deleted, never committed; for the App Store, the
 *           bundle id's app seen by a key whose role may upload builds. `refused` is only for the store refusing the
 *           key itself after a fresh token (revoked, deleted, never valid); a timeout, a 5xx or a clock-skew error is
 *           thrown, not answered.
 * Runtime: isomorphic
 * Governing contract: ADR 0439 (decision 8); ADR 0308 (a connection proves its access before use); STA-3666.
 */

/** Asks a store whether an account can release an app. */
export interface StoreAccessProbe {
  /**
   * Whether the account may release `appId` (a package name or bundle id).
   *
   * @returns `granted` when it may release it, `missing` when the store does not let it, `refused` when the store
   *          refuses the key itself.
   */
  readonly canRelease: (appId: string) => Promise<"granted" | "missing" | "refused">;
}
