/**
 * Stackra file contract:
 * Purpose: `PollCustomHostnameInput`, what `tenancy.custom_hostname.poll@1` takes: the provider id of the custom
 *          hostname to read (STA-3549).
 * Boundary: a shape class in its own file. The id is Cloudflare's custom hostname id (letters, digits, `_` and `-`),
 *           never a path. It registers its schema when the module loads (STA-339 replaces the registration).
 * Runtime: node
 * Governing contract: ADR 0294 (decisions 4, 13 and 26); ADR 0305 (one declaration per file); STA-3549.
 */
import { registerSchemas, Schema, Str } from "@stackra/validation";
import { z } from "zod";

/**
 * A hostname to poll.
 *
 * @example
 * PollCustomHostnameInput.create({ customHostnameId: "0b1c…" });
 */
export class PollCustomHostnameInput extends Schema {
  /** The provider's id of the custom hostname. */
  @Str({
    min: 1,
    max: 64,
  })
  customHostnameId!: string;
}

// shortcut: registered here until gen writes the package's #stackra/schemas registration (STA-339).
registerSchemas([
  [
    PollCustomHostnameInput,
    z.object({
      customHostnameId: z
        .string()
        .min(1)
        .max(64)
        .regex(/^[A-Za-z0-9_-]+$/),
    }),
  ],
]);
