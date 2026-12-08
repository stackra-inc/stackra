/**
 * Stackra file contract:
 * Purpose: `RequirementsModule`, the root module of the Requirements Center: what it shares with a host's modules (the
 *          publishing gate and the services a host's own screens or jobs call).
 * Boundary: the key is the package key (`requirements`), the namespace of every permission, event, setting, table and
 *           i18n key here. No bindings list: gen discovers each kind from its group folder, binds the shipped drivers
 *           (a host replaces one with `@Replaces(<Port>)`) and infers edges from constructor types.
 * Runtime: node
 * Governing contract: ADR 0294 (decisions 12, 15 and 16); ADR 0305; ADR 0263 (gen writes the wiring).
 */
import { Module } from "@stackra/container";

import { PublishingGateService } from "#node/services/publishing-gate.service";
import { RequirementCatalogueService } from "#node/services/requirement-catalogue.service";
import { RequirementCenterService } from "#node/services/requirement-center.service";

/**
 * A host takes it by listing the package as a dependency.
 *
 * @example
 * // services/os/package.json
 * { "dependencies": { "@stackra/requirements": "workspace:*" } }
 */
export class RequirementsModule extends Module({
  exports: [PublishingGateService, RequirementCatalogueService, RequirementCenterService],
}) {}
