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
  "packages/communication/notifications/src/core/constants/notifications-config-schema.constant.ts#driver",
  "packages/data/filesystem/src/core/constants/filesystem-config-schema.constant.ts#disk",
  "packages/data/media/src/core/constants/media-config-schema.constant.ts#uploader",
  "packages/foundation/config/src/core/constants/signer-config-schema.constant.ts#driver",
  "packages/runtime/app/src/core/constants/edge-config-schema.constant.ts#nonces",
  "packages/runtime/cache/src/core/constants/cache-config-schema.constant.ts#driver",
  "packages/runtime/queue/src/core/constants/broker-config-schema.constant.ts#driver",
  "packages/runtime/realtime/src/core/constants/realtime-config-schema.constant.ts#driver",
  "packages/security/identity/src/core/constants/identity-config-schema.constant.ts#approvalChallenges",
  "packages/security/tenancy/src/core/constants/custom-hostnames-config-schema.constant.ts#driver",
  "packages/security/tenancy/src/core/constants/tenant-keys-config-schema.constant.ts#driver",
  "packages/security/tenancy/src/core/constants/tenant-keys-config-schema.constant.ts#store",
]);
