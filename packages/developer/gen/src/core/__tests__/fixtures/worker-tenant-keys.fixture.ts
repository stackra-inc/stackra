/**
 * Stackra file contract:
 * Purpose: `WORKER_TENANCY` and `workerNotesWithEncryptedFields`, the Workers fixtures of the `secret` KeyProvider (ADR
 *          0188 amendment of 2026-12-08): tenancy's manifest tables of `KeyProvider` (`ephemeral` and `kms` on the
 *          engine only, `secret` listing `worker` in `runtimes`) and `TenantDataKeyStore` (`memory`, and `postgres`
 *          listing `worker`), and the notes service of `WORKER_NOTES_IR` with a model that has encrypted fields, its
 *          Workers environments' `tenancy.tenant_keys` values and its Secrets Store refs set by the caller.
 * Boundary: test data only, shared by the Workers emitter tests; it mirrors tenancy's committed manifest rows.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0542 (decision 5); ADR 0188 (amendment of 2026-12-08).
 */
import { WORKER_NOTES_IR } from "#core/__tests__/fixtures/worker-notes-ir.fixture";
import type { DeclaredClass } from "#core/types/declared-class.type";
import type { MemberIR } from "#core/types/member-ir.type";

/** Tenancy's `KeyProvider` and `TenantDataKeyStore` tables, as its manifest lists them. */
export const WORKER_TENANCY = {
  package: "@stackra/tenancy",
  manifest: {
    member: "tenancy",
    package: "@stackra/tenancy",
    version: "0.36.0",
    drivers: [
      {
        port: "KeyProvider",
        key: "contracts.KeyProvider",
        candidates: ["ephemeral", "kms", "secret"],
        classes: {
          ephemeral: { class: "EphemeralKeyProviderDriver", from: "@stackra/tenancy/node" },
          kms: {
            class: "KmsKeyProviderDriver",
            from: "@stackra/tenancy/node",
            deps: [
              { class: { name: "TenantKeysConfig", from: "@stackra/tenancy" } },
              { class: { name: "KmsClient", from: "@stackra/config/contracts" } },
              { class: { name: "TenantDataKeyStore", from: "@stackra/tenancy/contracts" } },
            ],
          },
          secret: {
            class: "SecretKeyProviderDriver",
            from: "@stackra/tenancy/node",
            deps: [
              { class: { name: "TenantKeysConfig", from: "@stackra/tenancy" } },
              { class: { name: "SecretStore", from: "@stackra/config/contracts" } },
              { class: { name: "TenantDataKeyStore", from: "@stackra/tenancy/contracts" } },
            ],
            runtimes: ["node", "worker"],
          },
        },
        selectedBy: "config:tenancy.tenant_keys.driver",
        config: { class: "TenantKeysConfig", from: "@stackra/tenancy" },
      },
      {
        port: "TenantDataKeyStore",
        key: "tenancy.TenantDataKeyStore",
        candidates: ["memory", "postgres"],
        classes: {
          memory: { class: "MemoryTenantDataKeyStoreDriver", from: "@stackra/tenancy" },
          postgres: {
            class: "PostgresTenantDataKeyStoreDriver",
            from: "@stackra/tenancy/node",
            deps: [
              { class: { name: "TenantDataKeyService", from: "@stackra/tenancy/node" } },
              { class: { name: "TenantDataKeyWrapService", from: "@stackra/tenancy/node" } },
            ],
            runtimes: ["node", "worker"],
          },
        },
        selectedBy: "config:tenancy.tenant_keys.store",
        config: { class: "TenantKeysConfig", from: "@stackra/tenancy" },
      },
    ],
  },
} as unknown as MemberIR["dependencies"][number];

/** A notes model whose fields are sealed (`HasEncryptedFields`). */
const NOTE: DeclaredClass = {
  name: "Note",
  kind: "model",
  module: "notes",
  file: "src/node/models/note.model.ts",
  importPath: "#node/models/note.model",
  options: {},
  deps: [],
  facets: [],
  methods: [],
  refusals: [],
  statics: {},
  traits: [{ name: "HasEncryptedFields", args: [] }],
};

/**
 * The notes service on Workers with an encrypted model and tenancy, each Workers environment's `tenancy.tenant_keys`
 * values set to `keys` (none when undefined) and its Secrets Store refs to `stored`.
 */
export function workerNotesWithEncryptedFields(
  keys: Readonly<Record<string, unknown>> | undefined,
  stored: readonly string[],
): MemberIR {
  const values = (environment: string) => ({
    ...WORKER_NOTES_IR.runwayConfig?.[environment],
    ...(keys === undefined ? {} : { "tenancy.tenant_keys": keys }),
  });
  return {
    ...WORKER_NOTES_IR,
    classes: [...WORKER_NOTES_IR.classes, NOTE],
    packages: [...(WORKER_NOTES_IR.packages ?? []), "@stackra/config", "@stackra/tenancy"],
    dependencies: [...WORKER_NOTES_IR.dependencies, WORKER_TENANCY],
    runwayConfig: { production: values("production"), staging: values("staging") },
    workers: {
      ...WORKER_NOTES_IR.workers,
      secretsStore: {
        ...WORKER_NOTES_IR.workers.secretsStore,
        ...Object.fromEntries(stored.map((name) => [name, name])),
      },
    },
  };
}
