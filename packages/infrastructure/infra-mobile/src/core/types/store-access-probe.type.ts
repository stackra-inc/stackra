/**
 * Stackra file contract:
 * Purpose: `StoreAccessProbe`, the port `checkStoreInvite` asks whether an invite's account can release one app: for
 *          Play, the platform's publishing service account opens and deletes an edit on the package; for the App
 *          Store, the scope's individual key looks the bundle id up.
 * Boundary: a port; this package never calls a store (its AGENTS rules). The adapter lives with the store clients
 *           (the store-account Connection classes of STA-3666's key half) and is built for one scope's call: an App
 *           Store probe signs with that scope's key only.
 * Runtime: isomorphic
 * Governing contract: ADR 0439 (decision 8); ADR 0308 (a connection proves its access before use); STA-3666.
 */

/** Asks a store whether an account can release an app. */
export interface StoreAccessProbe {
  /**
   * Whether the account may release `appId` (a package name or bundle id).
   *
   * @returns `granted` when it may, `missing` when the store does not show the app to it, `refused` when the store
   *          refuses the key itself (revoked, deleted or never valid).
   */
  readonly canRelease: (appId: string) => Promise<"granted" | "missing" | "refused">;
}
