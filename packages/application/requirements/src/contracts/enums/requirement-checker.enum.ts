/**
 * Stackra file contract:
 * Purpose: `RequirementChecker`, the automatic checks the package ships, by the key a catalogue entry names.
 * Boundary: codes only; `RequirementCheckService` dispatches on them through the store connection and listing ports.
 *           A catalogue naming a key not listed here fails its check with `checker_unknown`, never passes.
 * Runtime: isomorphic
 * Governing contract: ADR 0545 (decision 6); STA-3735 ("the connection works, the team id is not Figentra's, the
 *                     listing names the member as seller").
 */
import { Enum } from "@stackra/contracts";

/**
 * Each key is one question the platform can answer without the member.
 *
 * @example
 * { "check": { "kind": "automatic", "checker": "store_connection" } }
 */
export const RequirementChecker = Enum.of({
  /** The scope's store-account connection exists and its check passes (STA-3666's invite-first connections). */
  StoreConnection: ["store_connection", {}],
  /** The connected Apple team is not one of the platform's own teams (the team ids are a setting, never code). */
  TeamNotPlatform: ["team_not_platform", {}],
  /** The store listing names the member's legal entity as seller and copyright holder. */
  ListingNamesMember: ["listing_names_member", {}],
});

/** One of the codes above. */
export type RequirementChecker = Enum.Value<typeof RequirementChecker>;
