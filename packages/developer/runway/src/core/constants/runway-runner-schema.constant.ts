/**
 * Stackra file contract:
 * Purpose: `RUNWAY_RUNNER_SCHEMA`, one entry of the root runway's `providers.runners` block: a machine besides a GitHub Actions
 *          job that may run Runway's proved commands (secret reads and sync, `runway principals --apply`, a deploy behind
 *          an environment's approval). Each runner names the vault that vouches for it (`vault`, an https origin), the
 *          vault machine identity it must log in as (`identityId`, with `identityName` for people), the root-owned
 *          file on that machine that holds the identity's Universal Auth credential (`credentials`), and the
 *          environments the product accepts it for (`environments`). ADR 0523 amendment of 2026-12-09 (STA-3856, G6).
 * Boundary: validation only; names, an origin, an id and a path: never a credential. `providers` stays an open block in
 *           the root schema (the other providers are checked by their owners), so `runnersOf` parses this one itself
 *           and the published JSON Schema does not change. Strict: a misspelt key is refused, not ignored.
 * Runtime: isomorphic
 * Governing contract: ADR 0523 (amendment of 2026-12-09: the build box as a second proved runner); ADR 0173 (names in
 *                     git, values never); STA-2100; STA-3856.
 */
import { z } from "zod";

/** One runner the product accepts. */
export const RUNWAY_RUNNER_SCHEMA = z.strictObject({
  // The vault that issues the runner's identity and checks its credential: https only, so the login and the
  // identity it answers cannot be read or swapped on the way (the trust anchor, like GitHub's issuer for a job).
  vault: z
    .string()
    .url("Expected the vault's https origin")
    .regex(/^https:\/\/[^/?#]+\/?$/, "Expected the vault's https origin, with no path"),
  // The machine identity's id, which the vault's login must answer. Public, like a GitHub repository name.
  identityId: z.string().uuid("Expected the vault machine identity's id (a UUID)"),
  // The identity's display name (`tanel-build-runway`), for people reading runway.yaml and the proof's log line.
  identityName: z
    .string()
    .regex(/^[a-z0-9][a-z0-9-]{0,62}$/, "Expected a lower-case identity name")
    .optional(),
  // The root-owned, mode 0600 (or stricter) JSON file holding `{ "clientId", "clientSecret" }` on that machine.
  credentials: z
    .string()
    .regex(/^\/[^\0]+$/, "Expected an absolute path on the runner")
    .refine((path) => !path.split("/").includes(".."), "Expected a path without '..'"),
  // The runway environments this runner may prove; an environment left out keeps its GitHub-only proof.
  environments: z
    .array(z.string().regex(/^[a-z][a-z0-9-]*$/, "Expected a runway environment name"))
    .min(1, "List at least one environment the runner is accepted for")
    .refine((names) => new Set(names).size === names.length, "List each environment once"),
});
