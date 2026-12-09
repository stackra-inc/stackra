/**
 * Stackra file contract:
 * Purpose: `WORKERS_PACKAGE_PRESETS`, the Workers target's presets that apply only to a service that installs a given
 *          package, by package name (ADR 0542 decisions 4 and 9): the config defaults that select the package's Workers
 *          drivers and the secrets they read from the Secrets Store. `@stackra/tenancy`: tenant data keys on the
 *          `secret` KeyProvider and the `postgres` TenantDataKeyStore (`tenancy.tenant_keys`), the only drivers of
 *          those ports a Worker may take (the others keep keys in one isolate or need a cloud role, ADR 0188 amendment
 *          of 2026-12-08), and the root key secret `STACKRA_TENANT_ROOT_KEYS` the `secret` driver wraps the keys with
 *          (`r1:<32 random bytes, base64url>`). `stackra create --target workers` writes the config into each
 *          environment's `defaults.service.config` and the secret into the member's Secrets Store refs when a service
 *          of the starter installs the package; `stackra dev` on Workers generates a dev value of that form.
 * Boundary: data only; frozen. Kept apart from `WORKERS_SERVICE_CONFIG`, which every service on Workers takes, because
 *           a config key belongs to the package whose config class reads it, and a service that does not install the
 *           package has no use for it. Names and driver names only, never a value.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (decisions 4, 5, 8 and 9); ADR 0188 (amendment of 2026-12-08); ADR 0173; STA-3671;
 *                     ADR 0541 (amendment of 2026-12-09); STA-3944.
 */
import type { WorkersPackagePreset } from "#core/types/workers-package-preset.type";

/** The Workers presets of the packages a service may install, by package name. */
export const WORKERS_PACKAGE_PRESETS: Readonly<Record<string, WorkersPackagePreset>> =
  Object.freeze({
    "@stackra/tenancy": Object.freeze({
      // gen refuses a Workers environment that leaves either unset (`worker_driver_not_loadable`, STA-3671)
      config: Object.freeze({
        "tenancy.tenant_keys": Object.freeze({ driver: "secret", store: "postgres" }),
      }),
      // the `secret` KeyProvider's root key, one version; gen refuses it outside the Secrets Store refs
      secrets: Object.freeze({ STACKRA_TENANT_ROOT_KEYS: "r1:{random}" }),
    }),
    "@stackra/realtime": Object.freeze({
      // the per-isolate `memory` driver is refused outside dev and test (ADR 0541 amendment of 2026-12-09, STA-3944);
      // gen's Workers entry exports `RealtimeRoomObject` for this driver (WORKER_DURABLE_OBJECT_CLASSES)
      config: Object.freeze({ realtime: Object.freeze({ driver: "durable_object" }) }),
      secrets: Object.freeze({}),
    }),
  });
