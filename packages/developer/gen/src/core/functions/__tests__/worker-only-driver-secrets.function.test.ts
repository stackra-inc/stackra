/**
 * Stackra file contract:
 * Purpose: unit tests of `workerOnlyDriverSecrets` (STA-3671): the `secret` KeyProvider's root key name for each Workers
 *          environment that selects it (the config's name, else `STACKRA_TENANT_ROOT_KEYS`), each once and sorted;
 *          nothing for an environment on another driver, an engine-only service or a member without tenancy.
 * Boundary: test only; the notes service of `WORKER_NOTES_IR` with tenancy's tables.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0542 (decision 2); ADR 0188 (amendment of 2026-12-08).
 */
import { describe, expect, it } from "@stackra/testing";

import { WORKER_NOTES_IR } from "#core/__tests__/fixtures/worker-notes-ir.fixture";
import { workerNotesWithEncryptedFields } from "#core/__tests__/fixtures/worker-tenant-keys.fixture";
import { workerOnlyDriverSecrets } from "#core/functions/worker-only-driver-secrets.function";

describe(workerOnlyDriverSecrets, () => {
  it("names the root key secret of each Workers environment on the secret driver", () => {
    expect(
      workerOnlyDriverSecrets(workerNotesWithEncryptedFields({ driver: "secret" }, [])),
    ).toEqual(["STACKRA_TENANT_ROOT_KEYS"]);
    const ir = workerNotesWithEncryptedFields(
      { driver: "secret", rootKeysSecret: "ACME_ROOT_KEYS" },
      [],
    );
    expect(workerOnlyDriverSecrets(ir)).toEqual(["ACME_ROOT_KEYS"]);
    // production renames it, staging keeps the default: both are read
    const mixed = {
      ...ir,
      runwayConfig: {
        ...ir.runwayConfig,
        staging: { ...ir.runwayConfig?.["staging"], "tenancy.tenant_keys": { driver: "secret" } },
      },
    };
    expect(workerOnlyDriverSecrets(mixed)).toEqual(["ACME_ROOT_KEYS", "STACKRA_TENANT_ROOT_KEYS"]);
  });

  it("names nothing for another driver, an engine-only service or a member without tenancy", () => {
    expect(workerOnlyDriverSecrets(workerNotesWithEncryptedFields({ driver: "kms" }, []))).toEqual(
      [],
    );
    expect(workerOnlyDriverSecrets(workerNotesWithEncryptedFields(undefined, []))).toEqual([]);
    const { workers: _workers, ...engine } = workerNotesWithEncryptedFields(
      { driver: "secret" },
      [],
    );
    expect(workerOnlyDriverSecrets(engine)).toEqual([]);
    expect(workerOnlyDriverSecrets(WORKER_NOTES_IR)).toEqual([]);
  });
});
