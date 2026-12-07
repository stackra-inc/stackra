/**
 * Stackra file contract:
 * Purpose: `JoinWaitlistInput`, what `identity.waitlist_entry.join@1` takes: the email to put on the waitlist
 *          (STA-3546).
 * Boundary: a shape class in its own file; personal data, never logged. The service trims and lower-cases it. It
 *           registers its schema when the module loads (STA-339 replaces the registration).
 * Runtime: node
 * Governing contract: ADR 0294 (decisions 4, 13 and 26); ADR 0305 (one declaration per file); STA-3546.
 */
import { registerSchemas, Schema, Str } from "@stackra/validation";
import { z } from "zod";

/**
 * A waitlist join.
 *
 * @example
 * JoinWaitlistInput.create({ email: "rana@example.com" });
 */
export class JoinWaitlistInput extends Schema {
  /** The email the person wants to sign up with. */
  @Str({
    min: 3,
    max: 254,
  })
  email!: string;
}

// shortcut: registered here until gen writes the package's #stackra/schemas registration (STA-339).
registerSchemas([[JoinWaitlistInput, z.object({ email: z.email().max(254) })]]);
