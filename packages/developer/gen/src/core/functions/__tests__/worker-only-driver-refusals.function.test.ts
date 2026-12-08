/**
 * Stackra file contract:
 * Purpose: unit tests of `workerOnlyDriverRefusals` (STA-3671): nothing for a port with no Workers-only driver, a
 *          service with no Workers target or a port not chosen by config; `worker_driver_not_loadable` (`unset`) naming
 *          the field and each Workers environment that leaves it unset; `worker_secret_not_in_store` for an environment
 *          on the `secret` driver whose root key secret (the config's name, else `STACKRA_TENANT_ROOT_KEYS`) is not in
 *          the Secrets Store refs; nothing for an environment on a driver the Worker cannot load (`emitWiring` refuses
 *          that one), and `other` for one on a driver it loads but must not take (a per-isolate `memory` store).
 * Boundary: test only; the notes service of `WORKER_NOTES_IR` with tenancy's tables.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0542 (decision 5); ADR 0188 (amendment of 2026-12-08).
 */
import { describe, expect, it } from "@stackra/testing";

import { WORKER_NOTES_IR } from "#core/__tests__/fixtures/worker-notes-ir.fixture";
import { workerNotesWithEncryptedFields } from "#core/__tests__/fixtures/worker-tenant-keys.fixture";
import { workerOnlyDriverRefusals } from "#core/functions/worker-only-driver-refusals.function";
import type { MemberIR } from "#core/types/member-ir.type";

const SELECT = "config:tenancy.tenant_keys.driver";
const LOST = [
  { name: "ephemeral", from: "@stackra/tenancy/node" },
  { name: "kms", from: "@stackra/tenancy/node" },
];

/** The findings for `KeyProvider` in `ir`. */
const of = (ir: MemberIR, select: string | undefined = SELECT) =>
  workerOnlyDriverRefusals(ir, "KeyProvider", "contracts.KeyProvider", select, LOST);

describe(workerOnlyDriverRefusals, () => {
  it("finds nothing for another port, an engine-only service or a port not chosen by config", () => {
    const ir = workerNotesWithEncryptedFields(undefined, []);
    expect(workerOnlyDriverRefusals(ir, "LockDriver", "locking.LockDriver", SELECT, LOST)).toEqual(
      [],
    );
    const { workers: _workers, ...engine } = ir;
    expect(of(engine)).toEqual([]);
    expect(
      workerOnlyDriverRefusals(ir, "KeyProvider", "contracts.KeyProvider", undefined, LOST),
    ).toEqual([]);
    expect(of(ir, "named:keys")).toEqual([]);
  });

  it("refuses the environments that leave the driver unset", () => {
    const ir = workerNotesWithEncryptedFields({ driver: "secret" }, ["STACKRA_TENANT_ROOT_KEYS"]);
    const staging = {
      ...ir,
      runwayConfig: {
        ...ir.runwayConfig,
        staging: WORKER_NOTES_IR.runwayConfig?.["staging"] ?? {},
      },
    };
    const findings = of(staging);
    expect(findings.map((finding) => finding.code)).toEqual(["worker_driver_not_loadable"]);
    expect(findings[0]?.message).toContain(
      "is chosen by `tenancy.tenant_keys.driver`, which the Workers environment staging of runway.yaml leaves unset, so the config's default among `ephemeral` (@stackra/tenancy/node), `kms` (@stackra/tenancy/node) would run",
    );
    expect(findings[0]?.message).toContain("refuse the port at its first call on Cloudflare");
  });

  it("refuses a root key secret the Secrets Store refs do not list, by the config's name or the default", () => {
    expect(
      of(workerNotesWithEncryptedFields({ driver: "secret" }, ["STACKRA_TENANT_ROOT_KEYS"])),
    ).toEqual([]);
    const missing = of(workerNotesWithEncryptedFields({ driver: "secret" }, []));
    expect(missing).toEqual([
      expect.objectContaining({
        code: "worker_secret_not_in_store",
        file: "runway.yaml",
        subject: "contracts.KeyProvider",
      }),
    ]);
    expect(missing[0]?.message).toContain(
      "runs on its `secret` driver in the Workers environments production, staging, and that driver reads the secret STACKRA_TENANT_ROOT_KEYS",
    );
    const renamed = of(
      workerNotesWithEncryptedFields({ driver: "secret", rootKeysSecret: "ACME_ROOT_KEYS" }, [
        "STACKRA_TENANT_ROOT_KEYS",
      ]),
    );
    expect(renamed.map((finding) => finding.message)).toEqual([
      expect.stringContaining("reads the secret ACME_ROOT_KEYS"),
    ]);
    // an environment on another driver is emitWiring's `configured` refusal, not this one's
    expect(of(workerNotesWithEncryptedFields({ driver: "kms" }, []))).toEqual([]);
  });

  it("refuses a driver the Worker loads but must not take, such as a per-isolate memory store", () => {
    const ir = workerNotesWithEncryptedFields({ driver: "secret", store: "memory" }, []);
    const findings = workerOnlyDriverRefusals(
      ir,
      "TenantDataKeyStore",
      "tenancy.TenantDataKeyStore",
      "config:tenancy.tenant_keys.store",
      [],
    );
    expect(findings.map((finding) => finding.code)).toEqual(["worker_driver_not_loadable"]);
    expect(findings[0]?.message).toBe(
      "TenantDataKeyStore (tenancy.TenantDataKeyStore) is set to `memory` by `tenancy.tenant_keys.store` in the Workers environments production, staging of runway.yaml. On Cloudflare Workers TenantDataKeyStore runs on its `postgres` driver only: its `memory` driver keeps the wrapped keys in one isolate, so another isolate would mint keys of its own and could not open what the first sealed (STA-3671)",
    );
  });
});
