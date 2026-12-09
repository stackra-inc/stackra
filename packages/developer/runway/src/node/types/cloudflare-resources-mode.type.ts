/**
 * Stackra file contract:
 * Purpose: `CloudflareResourcesMode`, what one `provisionCloudflareResources` run does: `names` prints the plan and
 *          calls nothing (the `--names` dry run), `plan` lists the account and reports what is missing, `apply` creates
 *          what is missing.
 * Boundary: a type only.
 * Runtime: node
 * Governing contract: ADR 0542 (decisions 3 and 4); STA-3856.
 */

/** Print only, compare with the account, or create what is missing. */
export type CloudflareResourcesMode = "names" | "plan" | "apply";
