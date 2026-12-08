/**
 * Stackra file contract:
 * Purpose: `ModerationCaseInput`, the input of `moderation.moderation_case.claim`: the item (kind and id, the path
 *          parameters).
 * Boundary: a schema class.
 * Runtime: node
 * Governing contract: ADR 0294 (decisions 2 and 21); STA-3547.
 */
import { registerSchemas, Schema } from "@stackra/validation";
import { z } from "zod";

import { CONTENT_KIND_PATTERN } from "#node/constants/content-kind-pattern.constant";

/**
 * The case's item.
 *
 * @example
 * ModerationCaseInput.create({ kind: "photo", id: "pho_1" });
 */
export class ModerationCaseInput extends Schema {
  /** The item's kind. */
  kind!: string;

  /** The item's public id. */
  id!: string;
}

// shortcut: registered here until gen writes the package's #stackra/schemas registration (STA-339).
registerSchemas([
  [
    ModerationCaseInput,
    z.object({ kind: z.string().regex(CONTENT_KIND_PATTERN), id: z.string().min(1).max(128) }),
  ],
]);
