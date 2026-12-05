/**
 * Stackra file contract:
 * Purpose: `DEV_POSTGRES_VARIABLE`, the environment variable that carries `stackra dev --postgres <url>`:
 *          `STACKRA_DEV_POSTGRES_URL`. A root `stackra dev --postgres` hands it to turbo, whose member runs read it
 *          (the starter's `dev` task passes `STACKRA_*` through), and a developer may set it instead of the flag. The
 *          `stackra db` commands read it during a `--postgres` dev session, since the session record keeps no password
 *          (STA-3294, question 10).
 * Boundary: a name only. Its value carries a password: it goes into process environments, never into output or files.
 * Runtime: node
 * Governing contract: STA-3294 (question 10: `stackra dev` without Docker); STA-3299 (no secret in the session record).
 */

/** The variable form of `stackra dev --postgres <url>`. */
export const DEV_POSTGRES_VARIABLE = "STACKRA_DEV_POSTGRES_URL";
