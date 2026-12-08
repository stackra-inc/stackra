/**
 * Stackra file contract:
 * Purpose: `RequirementCheckService`, the automatic checks: it dispatches a requirement's checker key to the store
 *          connection probe, the listing source and the pure outcome functions, for every store the requirement
 *          lists, and answers the first failure or a pass.
 * Boundary: read only; writes nothing (the action records the outcome). Fails closed: an unknown checker, an unset
 *           platform team list or legal-name list, an unknown team or listing, and a legal name or seller that is the
 *           platform's all fail. The scope id is the call's, never input.
 * Runtime: node
 * Governing contract: ADR 0545 (decision 6); STA-3666; STA-3735 ("verify what can be verified automatically").
 */
import { Service } from "@stackra/container";
import type { SettingsReader } from "@stackra/settings";

import type { StoreConnectionProbe } from "#contracts/ports/store-connection-probe.port";
import type { StoreListingSource } from "#contracts/ports/store-listing-source.port";
import type { CheckOutcome } from "#contracts/types/check-outcome.type";
import type { RequirementDefinition } from "#contracts/types/requirement-definition.type";
import { CHECK_MESSAGES } from "#core/constants/check-messages.constant";
import { connectionOutcome } from "#core/functions/connection-outcome.function";
import { sameLegalName } from "#core/functions/same-legal-name.function";
import { sellerOutcome } from "#core/functions/seller-outcome.function";
import { teamOutcome } from "#core/functions/team-outcome.function";
import { RequirementsSettings } from "#node/requirements.settings";

/** A failed outcome with the package's message for `code`. */
const failed = (code: string): CheckOutcome => ({
  passed: false,
  code,
  message: CHECK_MESSAGES[code] ?? null,
});

/**
 * One call per check run.
 *
 * @example
 * const outcome = await this.checks.run(definition, scopeId, answers);
 */
export class RequirementCheckService extends Service {
  /** The scope's store connections. */
  private readonly probe: StoreConnectionProbe;

  /** The scope's store listings. */
  private readonly listings: StoreListingSource;

  /** The platform team ids. */
  private readonly settings: SettingsReader;

  /**
   * @param probe - the bound store connection probe.
   * @param listings - the bound store listing source.
   * @param settings - the settings cascade.
   */
  constructor(probe: StoreConnectionProbe, listings: StoreListingSource, settings: SettingsReader) {
    super();
    this.probe = probe;
    this.listings = listings;
    this.settings = settings;
  }

  /**
   * Runs the requirement's checker for each of its stores.
   *
   * @param answers - the scope's recorded answers by requirement id (the legal name for the seller check).
   */
  async run(
    definition: RequirementDefinition,
    scopeId: string,
    answers: ReadonlyMap<string, string | null>,
  ): Promise<CheckOutcome> {
    const check = definition.check;
    if (check.kind !== "automatic") return failed("checker_unknown");
    let last: CheckOutcome = failed("checker_unknown");
    for (const store of definition.stores) {
      switch (check.checker) {
        case "store_connection": {
          last = connectionOutcome(await this.probe.probe(scopeId, store));
          break;
        }
        case "team_not_platform": {
          const { platformTeamIds } = await this.settings.get(RequirementsSettings);
          // No platform team configured means the platform cannot tell its team from the member's: fail closed.
          last =
            platformTeamIds.length === 0
              ? failed("platform_team_unset")
              : teamOutcome(await this.probe.probe(scopeId, store), platformTeamIds);
          break;
        }
        case "listing_names_member": {
          const legalName =
            check.legalNameFrom === null ? null : (answers.get(check.legalNameFrom) ?? null);
          const { platformLegalNames } = await this.settings.get(RequirementsSettings);
          // The legal name is the member's own answer, so it must not be the platform's: fail closed when the
          // platform's names are not configured, and when the answer or the listing's seller is one of them.
          if (platformLegalNames.length === 0) {
            last = failed("platform_names_unset");
            break;
          }
          const listing = await this.listings.listingOf(scopeId, store);
          const names = [legalName, listing?.seller ?? null].filter(
            (name): name is string => name !== null,
          );
          if (
            names.some((name) =>
              platformLegalNames.some((own) => sameLegalName(name, own, "equal")),
            )
          ) {
            last = failed("seller_is_platform");
            break;
          }
          // The App Store shows a copyright line, so it must name the member too; Google Play has none.
          last = sellerOutcome(listing, legalName, store === "app_store");
          break;
        }
        default: {
          return failed("checker_unknown");
        }
      }
      if (!last.passed) return last;
    }
    return last;
  }
}
