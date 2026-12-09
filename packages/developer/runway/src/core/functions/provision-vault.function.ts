/**
 * Stackra file contract:
 * Purpose: `provisionVault(layout, provisioner, options)`, gap G4 of the OS identity staging plan (STA-3858): makes the
 *          vault hold what one environment of a product needs, as the run book did by hand:
 *          1. the project (found by slug, then display name; created with the layout's slugs when missing);
 *          2. the vault environment (the vault makes dev, staging and prod with a project; a re-made one may lack it);
 *          3. every folder of the layout, parent first;
 *          4. each machine identity with its built-in role (added, or the role added to the roles it holds).
 *          A dry run (`--names`) reads the same names and lists what it would create, writing nothing; everything under
 *          a project or environment that does not exist yet is listed as `would-create` without asking the vault.
 * Boundary: additive and idempotent: it never deletes, renames or lowers a role, and a second run answers `exists` for
 *           every object. Names only: no secret is created, read or printed here (`ensureGeneratedSecrets` does the
 *           secrets). Each object is logged as it is handled (`vaultChangeLine`).
 * Runtime: isomorphic
 * Governing contract: ADR 0525 (amendment of 2026-12-09); ADR 0173; the reference script
 *                     platform/hosts/vault/scripts/ensure-product-projects.mjs (2026-12-09); STA-3858.
 */
import { ensureVaultFolder } from "#core/functions/ensure-vault-folder.function";
import { vaultChangeLine } from "#core/functions/vault-change-line.function";
import { vaultFolderState } from "#core/functions/vault-folder-state.function";
import type { VaultProvisioner } from "#core/ports/vault-provisioner.port";
import type { VaultChange } from "#core/types/vault-change.type";
import type { VaultLayout } from "#core/types/vault-layout.type";
import type { VaultRunOptions } from "#core/types/vault-run-options.type";

/**
 * Provisions the project part of `layout`.
 *
 * @throws RunwayUnresolvedError when the vault refuses a call (the driver names the step and the status), or a listed
 *         machine identity does not exist in the organisation.
 * @example
 * const changes = await provisionVault(vaultLayoutOf(root, "staging")!, vault, { dryRun: false, log: console.log });
 */
export async function provisionVault(
  layout: VaultLayout,
  provisioner: VaultProvisioner,
  options: VaultRunOptions,
): Promise<VaultChange[]> {
  const changes: VaultChange[] = [];
  const note = (change: VaultChange): void => {
    changes.push(change);
    options.log(vaultChangeLine(change));
  };
  const environment = layout.vaultEnvironment;
  const grantLine = (name: string, role: string): string =>
    `${name} as ${role} on ${layout.project}`;

  // 1. The project.
  let project = await provisioner.findProject(layout.project);
  if (project === undefined && options.dryRun) {
    note({
      kind: "project",
      target: layout.project,
      status: "would-create",
      detail: `slug ${layout.slugs[0] ?? "?"}`,
    });
    // Nothing under a project that does not exist can exist: list the rest as it would be created.
    for (const folder of layout.folders)
      note({
        kind: "folder",
        target: `${layout.project}/${environment}:${folder}`,
        status: "would-create",
      });
    for (const identity of layout.identities)
      note({
        kind: "identity",
        target: grantLine(identity.name, identity.role),
        status: "would-create",
      });
    return changes;
  }
  if (project === undefined) {
    project = await provisioner.createProject(layout.project, layout.slugs);
    note({
      kind: "project",
      target: layout.project,
      status: "created",
      detail: `slug ${project.slug}`,
    });
  } else
    note({
      kind: "project",
      target: layout.project,
      status: "exists",
      detail: `slug ${project.slug}`,
    });

  // 2. The environment.
  const state = vaultFolderState(options.dryRun);
  if (!(await provisioner.environments(project)).includes(environment)) {
    if (options.dryRun) {
      note({
        kind: "environment",
        target: `${layout.project}/${environment}`,
        status: "would-create",
      });
      state.missing.add(`${project.id}/${environment}:/`);
    } else {
      await provisioner.createEnvironment(project, environment);
      note({ kind: "environment", target: `${layout.project}/${environment}`, status: "created" });
    }
  } else
    note({ kind: "environment", target: `${layout.project}/${environment}`, status: "exists" });

  // 3. The folders, parent first (the layout lists parents before children, and each chain is walked anyway).
  const seen = new Set<string>();
  for (const folder of layout.folders)
    for (const change of await ensureVaultFolder(provisioner, project, environment, folder, state))
      if (!seen.has(change.target)) {
        seen.add(change.target);
        note(change);
      }

  // 4. The machine identities: added, or the role added; a role it holds is never taken away.
  for (const identity of layout.identities) {
    const target = grantLine(identity.name, identity.role);
    const roles = await provisioner.identityRoles(project, identity.name);
    if (roles?.includes(identity.role) === true)
      note({ kind: "identity", target, status: "exists" });
    else if (options.dryRun) note({ kind: "identity", target, status: "would-create" });
    else {
      await provisioner.grantIdentity(project, identity.name, identity.role);
      note({ kind: "identity", target, status: "created" });
    }
  }
  return changes;
}
