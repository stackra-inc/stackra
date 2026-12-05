/**
 * Stackra file contract:
 * Purpose: `ENGINE_LINK_VARIABLES`, the environment variables that fill `RunwayConfig`'s engine-cloud AWS link
 *          (`encoreAwsAccountId`, `encoreExternalId`): the account the engine's cloud deploys from and the external id
 *          of its role, which infra-aws's baseline trusts for an environment whose services ship there. The runway
 *          file held them under its engine block until 0.34.0 removed it. Like `ENGINE_APP_VARIABLE`, they serve one
 *          internal product's host mode, are not offered to users and appear in no public doc.
 * Boundary: data only. Names follow the configuration layer's `STACKRA_<KEY>_<FIELD>` convention (key `runway`);
 *           values are `ref:<path>` (resolved by the Pulumi program) or literals; empty means not set.
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decisions 19 and 20: the env layer); ADR 0171 (`ref:` values); ADR 0289 (decision 5);
 *                     the owner's ruling of 2026-12-04.
 */

/** The variables of the engine-cloud AWS link, by `RunwayConfig` field. */
export const ENGINE_LINK_VARIABLES = Object.freeze({
  /** The engine cloud's AWS account id. */
  encoreAwsAccountId: "STACKRA_RUNWAY_ENCORE_AWS_ACCOUNT_ID",
  /** The external id the engine cloud's role assumption carries. */
  encoreExternalId: "STACKRA_RUNWAY_ENCORE_EXTERNAL_ID",
});
