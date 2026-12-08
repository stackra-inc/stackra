/**
 * Stackra file contract:
 * Purpose: `ContactRequirementSupportOutput`, the output of `requirements.requirement.support@1`: the conversation the support desk opened or reused.
 * Boundary: a shape class in its own file. It registers its schema when the module loads (STA-339 replaces
 *           the registration).
 * Runtime: node
 * Governing contract: ADR 0294 (decisions 4, 13 and 26); ADR 0305 (one declaration per file); STA-3735.
 */
import { registerSchemas, Schema } from "@stackra/validation";
import { z } from "zod";

/**
 * The checklist row links to it.
 *
 * @example
 * return ContactRequirementSupportOutput.create({ conversationId, url: null });
 */
export class ContactRequirementSupportOutput extends Schema {
  /** The desk's id of the conversation. */
  conversationId!: string;

  /** Where the member continues it; null when the desk has no page. */
  url!: string | null;
}

// shortcut: registered here until gen writes the package's #stackra/schemas registration (STA-339).
registerSchemas([
  [
    ContactRequirementSupportOutput,
    z.object({ conversationId: z.string(), url: z.string().nullable() }),
  ],
]);
