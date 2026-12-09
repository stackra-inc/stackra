/**
 * Stackra file contract:
 * Purpose: unit tests of `MemoryVaultProvisionerDriver` (STA-3858): it refuses a slug under five characters as the
 *          vault does and takes the next; a project comes with dev, staging and prod; a folder needs its parent; a
 *          second create of a name answers `exists` and keeps the first value; an empty or absent value pipes nothing;
 *          and its listings are names only.
 * Boundary: test only; in memory.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0525 (amendment of 2026-12-09); STA-3858.
 */
import { describe, expect, it } from "@stackra/testing";

import { MemoryVaultProvisionerDriver } from "#node/drivers/memory-vault-provisioner.driver";

describe(MemoryVaultProvisionerDriver, () => {
  it("behaves as the vault where Runway depends on it", async () => {
    const vault = new MemoryVaultProvisionerDriver();
    const project = await vault.createProject("os", ["os", "os-vault"]);
    expect(project.slug).toBe("os-vault");
    expect(await vault.environments(project)).toEqual(["dev", "staging", "prod"]);
    await expect(vault.createFolder(project, "staging", "/runtime", "platform")).rejects.toThrow(
      "does not exist",
    );
    await vault.createFolder(project, "staging", "/", "runtime");
    await vault.createFolder(project, "staging", "/runtime", "platform");
    expect(await vault.folders(project, "staging", "/")).toEqual(["runtime"]);
    expect(await vault.folders(project, "staging", "/runtime")).toEqual(["platform"]);

    const secret = { name: "KEY", value: "first" };
    expect(await vault.createSecret(project, "staging", "/runtime/platform", secret)).toBe(
      "created",
    );
    expect(
      await vault.createSecret(project, "staging", "/runtime/platform", {
        name: "KEY",
        value: "second",
      }),
    ).toBe("exists");
    const got: string[] = [];
    await vault.pipeSecret(project, "staging", "/runtime/platform", "KEY", async (value) => {
      got.push(value);
    });
    expect(got).toEqual(["first"]);
    expect(
      await vault.pipeSecret(project, "staging", "/runtime", "KEY", async () => {
        got.push("x");
      }),
    ).toBe(false);
    expect(await vault.secretNames(project, "staging", "/runtime/platform")).toEqual(["KEY"]);
    expect(await vault.secretNames(project, "staging", "/runtime")).toEqual([]);
    expect(vault.secretKeys("os")).toEqual(["staging:/runtime/platform/KEY"]);
  });
});
