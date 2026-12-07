/**
 * Stackra file contract:
 * Purpose: `InviteToSignupInput`, what `identity.waitlist_entry.invite@1` takes: the email an admin lets sign up
 *          without waiting (STA-3546).
 * Boundary: a shape class in its own file; personal data, never logged. It is the waitlist page's create form, so
 *           its one field is the form's one field. The service trims and lower-cases the email. It registers its schema
 *           when the module loads (STA-339 replaces the registration).
 * Runtime: node
 * Governing contract: ADR 0294 (decisions 4, 13 and 26); ADR 0305 (one declaration per file); STA-3546.
 */
import { registerSchemas, Schema, Str } from "@stackra/validation";
import { z } from "zod";

/**
 * An invitation to sign up.
 *
 * @example
 * InviteToSignupInput.create({ email: "rana@example.com" });
 */
export class InviteToSignupInput extends Schema {
  /** The email to let sign up. */
  @Str({
    min: 3,
    max: 254,
  })
  email!: string;
}

// shortcut: registered here until gen writes the package's #stackra/schemas registration (STA-339).
registerSchemas([[InviteToSignupInput, z.object({ email: z.email().max(254) })]]);
