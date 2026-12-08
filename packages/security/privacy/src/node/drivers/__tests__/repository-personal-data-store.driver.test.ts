/**
 * Stackra file contract:
 * Purpose: unit tests of `RepositoryPersonalDataStoreDriver`: it reads through `find` by the subject property and
 *          copies only the declared fields, deletes through `purge` by id (nothing for no ids), and anonymises each
 *          row through `update` with the fields set to null; the committed manifest lists `worker` in its `runtimes`,
 *          so gen keeps the default store in a Workers wiring (STA-3765).
 * Boundary: test only; the repository's methods are spied on the `repositoryOf` token's prototype, so no database
 *           runs. The database integration belongs to the testing session's tiers. The manifest is read from disk.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0189; ADR 0542 (decision 5); STA-1375; STA-3765.
 */
import { readFileSync } from "node:fs";

import { CrudService, repositoryOf } from "@stackra/database";
import { afterEach, describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { PersonalDataStore } from "#contracts/ports/personal-data-store.port";
import { Customer } from "#core/__tests__/customer.fixture";
import { SUBJECT } from "#core/__tests__/subject.fixture";
import { RepositoryPersonalDataStoreDriver } from "#node/drivers/repository-personal-data-store.driver";

afterEach(() => vi.restoreAllMocks());

/** The committed member manifest of `@stackra/privacy`, three folders up from this test. */
const MANIFEST = new globalThis.URL("../../../../stackra.manifest.json", import.meta.url);

describe("RepositoryPersonalDataStoreDriver", () => {
  it("is a PersonalDataStore driver over the model's repository token", () => {
    expect(new RepositoryPersonalDataStoreDriver()).toBeInstanceOf(PersonalDataStore);
    expect(repositoryOf(Customer).prototype).toBeInstanceOf(CrudService);
  });

  it("is listed as worker-loadable in the manifest, so a Workers service keeps it (STA-3765)", () => {
    // gen's `isWorkerLoadable` reads `runtimes` from the manifest, not the class: both must say `worker`.
    const manifest = JSON.parse(readFileSync(MANIFEST, "utf8")) as {
      drivers: { key: string; classes: Record<string, { class: string; runtimes?: string[] }> }[];
    };
    const store = manifest.drivers.find((driver) => driver.key === "privacy.PersonalDataStore");
    expect(store?.classes.repository?.class).toBe("RepositoryPersonalDataStoreDriver");
    expect(store?.classes.repository?.runtimes).toEqual(["node", "worker"]);
  });

  it("finds by the subject property and copies only declared fields", async () => {
    const find = vi
      .spyOn(repositoryOf(Customer).prototype, "find")
      .mockResolvedValue([{ id: "cus_1", userId: SUBJECT, name: "Lina", tier: "gold" }] as never);

    await expect(
      new RepositoryPersonalDataStoreDriver().find(Customer, "userId", SUBJECT, ["name", "phone"]),
    ).resolves.toEqual([{ id: "cus_1", fields: { name: "Lina", phone: null } }]);
    expect(find.mock.calls).toEqual([[{ userId: SUBJECT }]]);
  });

  it("purges by id, and nothing for no ids", async () => {
    const purge = vi.spyOn(repositoryOf(Customer).prototype, "purge").mockResolvedValue(2);
    const store = new RepositoryPersonalDataStoreDriver();

    await expect(store.remove(Customer, [])).resolves.toBe(0);
    await expect(store.remove(Customer, ["cus_1", "cus_2"])).resolves.toBe(2);
    expect(purge.mock.calls).toEqual([[{ id: { $in: ["cus_1", "cus_2"] } }]]);
  });

  it("anonymises each row with the fields set to null", async () => {
    const update = vi
      .spyOn(repositoryOf(Customer).prototype, "update")
      .mockResolvedValue({} as never);

    await expect(
      new RepositoryPersonalDataStoreDriver().anonymise(Customer, ["cus_1", "cus_2"], ["phone"]),
    ).resolves.toBe(2);
    expect(update.mock.calls).toEqual([
      [{ id: "cus_1" }, { phone: null }],
      [{ id: "cus_2" }, { phone: null }],
    ]);
  });
});
