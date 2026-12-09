/**
 * Stackra file contract:
 * Purpose: `DEV_ONLY_DEFAULTS_ALLOWED`, the config schema fields that keep a `memory` or `ephemeral` default with no
 *          `refuseDevOnly` refusal, by `<path>#<field>`, each with the reason the value is fine in a deployment
 *          (ADR 0541, amendment of 2026-12-09; STA-3944).
 * Boundary: data only; `structureFindings` passes the keys to `checkDevOnlyDefaults`. An entry is a reviewed decision:
 *           add one only with a reason a reviewer can check (the value holds no state that must outlive the process,
 *           or another layer refuses it), never to quiet the check.
 * Runtime: node
 * Governing contract: ADR 0541 (amendment of 2026-12-09); ADR 0266 (decision 2); STA-3944.
 */

/** Reviewed dev-only defaults, `<path>#<field>` to the reason. */
export const DEV_ONLY_DEFAULTS_ALLOWED: Readonly<Record<string, string>> = Object.freeze({
  "packages/state/settings/src/core/constants/settings-config-schema.constant.ts#floors":
    "the floor source holds no stored data: it serves the registered floors in code, the same in every process (STA-3886)",
  "packages/foundation/config/src/core/constants/secrets-config-schema.constant.ts#store":
    "bootApp binds the boot environment's secrets as the SecretStore port unless the caller overrides it (STA-2804), so the memory driver serves only a test's useDrivers(\"memory\"); runway's `encore` value selects Encore secrets at gen",
  "packages/runtime/app/src/core/constants/edge-config-schema.constant.ts#keys":
    "the memory signing keys start empty, so a deployment that names no key refuses every edge-signed request: it fails closed, never open",
  "packages/state/query/src/core/constants/query-config-schema.constant.ts#queueLeader":
    "a client-side choice of which browser tab drains the offline queue; `memory` is one tab leading itself, and the queue it drains is persisted by its own store",
  "packages/cross-cutting/analytics/src/core/constants/analytics-config-schema.constant.ts#identityDriver":
    "the client's anonymous analytics id; `memory` keeps it for the page's life only, the consent-safe choice until the member opts into `cookie` or `storage`",
  "packages/data/storage/src/core/constants/storage-config-schema.constant.ts#driver":
    "the member's client storage: an app takes `web` or `native` from gen's per-runtime defaults ahead of this selector, and no server driver exists, so a service has no durable value to select and keeps nothing a restart can lose",
  "packages/experience/peripherals/src/core/constants/peripherals-config-schema.constant.ts#*":
    "a till's device drivers, chosen per terminal: `memory` is the no-device default that touches no hardware, so a member that never configures peripherals stays inert; `usedReceiptStore` has only `memory` until a shared store ships (STA-3922 tracks the Workers and durable driver gaps)",
  "packages/experience/platform/src/core/constants/push-config-schema.constant.ts#provider":
    "the device's push registration transport, a client choice: `memory` registers nothing real and holds no state, so a deployment without push sends none instead of losing any",
  "packages/runtime/sandbox/src/core/constants/sandbox-config-schema.constant.ts#policies":
    "the egress allow-list source: `memory` starts empty and the gateway denies every request it has no policy for, so it fails closed",
  "packages/security/identity/src/core/constants/identity-config-schema.constant.ts#sessionStore":
    "a client's session store: gen gives each app its flow's driver (`bff`, `pkce`) ahead of this selector, and on a service the memory store holds no account, so nobody signs in through it (fails closed)",
});
