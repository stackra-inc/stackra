/**
 * Stackra file contract:
 * Purpose: `RequirementsOverview`, the output of `requirements.requirement.list@1`: the scope's catalogue version and
 *          one checklist per store.
 * Boundary: a shape class in its own file. It registers its schema when the module loads (STA-339 replaces the
 *           registration).
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decisions 4 and 13); ADR 0305 (one declaration per file); STA-3735.
 */
import { Field, registerSchemas, Schema } from "@stackra/validation";
import { z } from "zod";

import { STORE_CHECKLIST_SCHEMA } from "#core/constants/store-checklist-schema.constant";
import type { StoreChecklist } from "#core/types/store-checklist.type";

/**
 * What the Requirements Center page renders.
 *
 * @example
 * return RequirementsOverview.create({ catalogueVersion: catalogue.version, checklists });
 */
export class RequirementsOverview extends Schema {
  /** One checklist per store, App Store first. */
  // reason: catalogue texts are locale records (data a market overlay or the dashboard rewrites), which no shape type carries
  @Field(z.array(STORE_CHECKLIST_SCHEMA))
  checklists!: StoreChecklist[];

  /** The resolved catalogue's version, base plus market overlay. */
  catalogueVersion!: string;
}

// shortcut: registered here until gen writes the package's #stackra/schemas registration (STA-339).
registerSchemas([
  [
    RequirementsOverview,
    z.object({ catalogueVersion: z.string(), checklists: z.array(STORE_CHECKLIST_SCHEMA) }),
  ],
]);
