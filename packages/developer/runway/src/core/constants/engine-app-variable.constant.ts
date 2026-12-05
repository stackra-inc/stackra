/**
 * Stackra file contract:
 * Purpose: `ENGINE_APP_VARIABLE`, the environment variable that fills `RunwayConfig.encoreApp`, the app id the
 *          engine-cloud destination pushes to. The runway file no longer names it: its engine block is removed in
 *          0.34.0 (owner: "hard remove now"). The destination stays only for one internal product's host mode until
 *          it moves; it is not offered to users, so this name appears in no public doc, reference or scaffold.
 * Boundary: data only. The name follows the configuration layer's `STACKRA_<KEY>_<FIELD>` convention (key `runway`,
 *           field `encoreApp`), read through `RunwayConfig`'s env map by `buildConfig`; empty means not set.
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decisions 19 and 20: the env layer); ADR 0352 (decision 3); the owner's ruling of
 *                     2026-12-04.
 */

/** The variable that holds the engine-cloud app id. */
export const ENGINE_APP_VARIABLE = "STACKRA_RUNWAY_ENCORE_APP";
