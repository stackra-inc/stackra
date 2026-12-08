/**
 * Stackra file contract:
 * Purpose: `RequirementCatalogueService`, the catalogue a call works from: the source's base pack and the market
 *          overlay the settings name, with the settings' switched-off and optional requirements applied and validated.
 * Boundary: read only; resolves per call, so a dashboard change or a new pack applies on the next call without a
 *           restart. Runs in the caller's scope (the settings cascade reads the scope's levels).
 * Runtime: node
 * Governing contract: STA-3735 ("requirements are configuration (market packs, dashboard-editable), not code").
 */
import { Service } from "@stackra/container";
import type { SettingsReader } from "@stackra/settings";

import type { RequirementCatalogueSource } from "#contracts/ports/requirement-catalogue-source.port";
import type { RequirementCatalogue } from "#contracts/types/requirement-catalogue.type";
import type { RequirementDefinition } from "#contracts/types/requirement-definition.type";
import { RequirementNotFoundError } from "#core/errors/requirement-not-found.error";
import { resolveCatalogue } from "#core/functions/resolve-catalogue.function";
import { RequirementsSettings } from "#node/requirements.settings";

/**
 * Every action and query asks it for the catalogue.
 *
 * @example
 * const definition = await this.catalogue.definition("duns_number");
 */
export class RequirementCatalogueService extends Service {
  /** Where the packs come from. */
  private readonly source: RequirementCatalogueSource;

  /** The market and the dashboard adjustments. */
  private readonly settings: SettingsReader;

  /**
   * @param source - the bound catalogue source (the bundled packs unless a host replaces it).
   * @param settings - the settings cascade.
   */
  constructor(source: RequirementCatalogueSource, settings: SettingsReader) {
    super();
    this.source = source;
    this.settings = settings;
  }

  /**
   * The resolved catalogue.
   *
   * @throws CatalogueInvalidError when the packs or the settings give an invalid catalogue.
   */
  async current(): Promise<RequirementCatalogue> {
    const { market, disabled, optional } = await this.settings.get(RequirementsSettings);
    const base = await this.source.base();
    const overlay = market === "" ? null : await this.source.overlay(market);
    return resolveCatalogue(base, overlay, { disabled, optional });
  }

  /**
   * One requirement of the resolved catalogue, with the catalogue it came from.
   *
   * @throws RequirementNotFoundError when the id is not in the resolved catalogue.
   */
  async definition(
    requirementId: string,
  ): Promise<{ definition: RequirementDefinition; catalogue: RequirementCatalogue }> {
    const catalogue = await this.current();
    const definition = catalogue.requirements.find((entry) => entry.id === requirementId);
    if (definition === undefined) throw RequirementNotFoundError.create({ requirementId });
    return { definition, catalogue };
  }
}
