/**
 * Stackra file contract:
 * Purpose: `MobileConnectionFacts`, what the vault records about one of a scope's store Connections, as the
 *          store-connection port (`MobileConnectionLookup`) answers it to the mobile job: the Apple team id of an App
 *          Store Connect key, so ADR 0545's check can tell a member's team from the platform's.
 * Boundary: type only; ids only, never a key or a secret value.
 * Runtime: node
 * Governing contract: ADR 0545 (decision 6); ADR 0482 (keys by vault name only); STA-3666; STA-3734.
 */

/** What the vault records about one store Connection. */
export type MobileConnectionFacts = {
  /**
   * The Apple developer team id the App Store Connect key belongs to (`ABCDE12345`); absent for Google Play, or when
   * it is not known, which the mobile job refuses for App Store (it cannot prove the team is not the platform's).
   */
  readonly team?: string;
};
