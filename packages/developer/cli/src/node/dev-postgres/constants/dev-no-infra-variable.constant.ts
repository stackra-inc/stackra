/**
 * Stackra file contract:
 * Purpose: `DEV_NO_INFRA_VARIABLE`, the environment variable a root `stackra dev --no-infra` hands its member runs
 *          through turbo: `STACKRA_DEV_NO_INFRA=1` (the starter's `dev` task passes `STACKRA_*` through). turbo starts
 *          the members with a bare `stackra dev`, so without it a member run of a root `--postgres --no-infra` run
 *          would judge its containers as if `--no-infra` had not been given (STA-3294 review M4).
 * Boundary: a name only; its value is `1` or unset, never a secret. It counts only in a member run turbo started
 *           (`TURBO_HASH` set); one a developer exports is ignored elsewhere, as the dev compose step ignores it, so the
 *           check and the compose never disagree (review N4).
 * Runtime: node
 * Governing contract: STA-3294 (question 10; review M4, N4); STA-2664 (item 6: `--no-infra`).
 */

/** The variable form of a root run's `--no-infra`, for its member runs. */
export const DEV_NO_INFRA_VARIABLE = "STACKRA_DEV_NO_INFRA";
