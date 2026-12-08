/**
 * Stackra file contract:
 * Purpose: `StoreConnectionState`, what the store connection probe knows about a scope's store-account connection:
 *          whether it exists and works, and the team (or developer account) it reaches.
 * Boundary: type only; `StoreConnectionProbe` answers it. Ids only, never a key or a secret.
 * Runtime: isomorphic
 * Governing contract: STA-3666 (invite-first connections); ADR 0545 (decision 6); STA-3735.
 */

/**
 * The probe's answer for one scope and store.
 *
 * @example
 * const state: StoreConnectionState = { connected: true, working: true, teamId: "ABCDE12345", accountName: "Acme Ltd" };
 */
export type StoreConnectionState = {
  /** A connection for this store exists in the scope's vault. */
  readonly connected: boolean;
  /** Its own check passed just now (the key works, the invite was accepted). */
  readonly working: boolean;
  /** The Apple team id or Google developer account id it reaches; null when unknown. */
  readonly teamId: string | null;
  /** The account's display name, for the member; null when unknown. */
  readonly accountName: string | null;
};
