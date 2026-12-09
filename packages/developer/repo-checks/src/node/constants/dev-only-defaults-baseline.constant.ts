/**
 * Stackra file contract:
 * Purpose: `DEV_ONLY_DEFAULTS_BASELINE`, the config schema fields that still default to `memory` or `ephemeral` with
 *          no `refuseDevOnly` refusal and no reviewed reason, as `<path>#<field>`, so the `dev-only-defaults` check
 *          holds every new field to ADR 0541 while these are closed (STA-3944).
 * Boundary: data only; `structureFindings` passes these keys to `checkDevOnlyDefaults` beside
 *           `DEV_ONLY_DEFAULTS_ALLOWED`. A ratchet: drop an entry when its field is refused or reviewed; never add one.
 * Runtime: node
 * Governing contract: ADR 0541 (amendment of 2026-12-09); STA-3944.
 */

/** Open gaps, `<path>#<field>`. */
export const DEV_ONLY_DEFAULTS_BASELINE: readonly string[] = Object.freeze([
  // SignerConfig is built in every app with @stackra/config, injected or not, so a boot refusal here would fail every
  // deployed app that never signs; the refusal belongs where `Signer` is bound (STA-3984).
  "packages/foundation/config/src/core/constants/signer-config-schema.constant.ts#driver",
]);
