/**
 * Stackra file contract:
 * Purpose: `ListRequirementsInput`, the input of `requirements.requirement.list@1`: nothing; the scope is the caller's.
 * Boundary: a shape class in its own file. The scope is never input: row-level security and the call decide it. It registers its schema when the module loads (STA-339 replaces
 *           the registration).
 * Runtime: node
 * Governing contract: ADR 0294 (decisions 4, 13 and 26); ADR 0305 (one declaration per file); STA-3735.
 */
import { registerSchemas, Schema } from "@stackra/validation";
import { z } from "zod";

/**
 * Empty on purpose.
 *
 * @example
 * ListRequirementsInput.create({});
 */
export class ListRequirementsInput extends Schema {}

// shortcut: registered here until gen writes the package's #stackra/schemas registration (STA-339).
registerSchemas([[ListRequirementsInput, z.object({})]]);
