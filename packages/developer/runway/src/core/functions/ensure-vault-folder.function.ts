/**
 * Stackra file contract:
 * Purpose: `ensureVaultFolder(provisioner, project, environment, path, state)`, the folder `path` and every folder
 *          above it in one project's environment, created parent first when missing (STA-3858). `state` is the run's
 *          cache: the listing of each parent already read, and, in a dry run, the folders that would be created, so a
 *          child of a missing folder is listed without asking the vault about a parent that does not exist.
 * Boundary: additive only; it lists and creates, never deletes. Answers one `VaultChange` per folder of the chain.
 *           Internal: `provisionVault` and `ensureGeneratedSecrets` share it, each with a fresh `vaultFolderState`.
 * Runtime: isomorphic
 * Governing contract: ADR 0525 (amendment of 2026-12-09); STA-3858.
 */
import type { VaultProvisioner } from "#core/ports/vault-provisioner.port";
import type { VaultChange } from "#core/types/vault-change.type";
import type { VaultFolderState } from "#core/types/vault-folder-state.type";
import type { VaultProject } from "#core/types/vault-project.type";

/**
 * Ensures `path` and its parents.
 *
 * @example
 * await ensureVaultFolder(vault, project, "staging", "/runtime/platform", vaultFolderState(false)); // vaultFolderState from its own file
 */
export async function ensureVaultFolder(
  provisioner: VaultProvisioner,
  project: VaultProject,
  environment: string,
  path: string,
  state: VaultFolderState,
): Promise<VaultChange[]> {
  const changes: VaultChange[] = [];
  let parent = "/";
  for (const name of path.split("/").filter((part) => part !== "")) {
    const full = parent === "/" ? `/${name}` : `${parent}/${name}`;
    const target = `${project.name}/${environment}:${full}`;
    const key = (folder: string): string => `${project.id}/${environment}:${folder}`;
    // Under a folder a dry run would create, nothing exists yet: no listing is asked for.
    let exists = false;
    if (!state.missing.has(key(parent))) {
      let names = state.listed.get(key(parent));
      if (names === undefined) {
        names = new Set(await provisioner.folders(project, environment, parent));
        state.listed.set(key(parent), names);
      }
      exists = names.has(name);
      if (!exists && !state.dryRun) {
        await provisioner.createFolder(project, environment, parent, name);
        names.add(name);
        changes.push({ kind: "folder", target, status: "created" });
      }
    }
    if (exists) changes.push({ kind: "folder", target, status: "exists" });
    else if (state.dryRun) {
      state.missing.add(key(full));
      changes.push({ kind: "folder", target, status: "would-create" });
    }
    parent = full;
  }
  return changes;
}
