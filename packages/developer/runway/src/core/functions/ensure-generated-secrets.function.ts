/**
 * Stackra file contract:
 * Purpose: `ensureGeneratedSecrets(layout, ports, options)`, gap G3 of the OS identity staging plan (STA-3858): makes
 *          every secret the environment declares exist, once, without a person handling a value. For each secret, in
 *          name order:
 *          1. this product's folder: a `generate` secret is made by its format (`generateSecret`) and created when the
 *             name is absent; a `from` secret is piped from the owning product's folder when the owner holds it, and is
 *             `blocked` (naming the owner) when it does not yet;
 *          2. a `scope: platform` secret is piped into each consumer's folder that lacks it (the folder is created
 *             first); a consumer project that does not exist yet is `blocked`, as its own `vault ensure` makes it;
 *          3. each Secrets Store copy of the secret (a Worker member's binding) is created under its store name when the
 *             store lacks it.
 *          A dry run (`--names`) reads names only and lists what would be created.
 * Boundary: create only, never overwrite: a name already in a folder or a store is `exists` and is not read, compared
 *           or replaced, and a create that races another run answers `exists`. A value is made in memory, written
 *           straight to the vault, then dropped; copies read it from the vault through `pipeSecret`, whose callback
 *           writes it at once. No line, error or answer carries a value or its length. A real run whose layout needs
 *           the store refuses, before it writes anything, when the job has no Secrets Store driver or store id.
 * Runtime: isomorphic
 * Governing contract: ADR 0525 (amendment of 2026-12-09); ADR 0542 (decision 8); ADR 0173; the reference script
 *                     platform/hosts/vault/scripts/billing-staging-runtime-secrets.mjs (2026-12-09); STA-3858.
 */
import { SECRET_GENERATORS } from "#core/constants/secret-generators.constant";
import { RunwayUnresolvedError } from "#core/errors/runway-unresolved.error";
import { ensureVaultFolder } from "#core/functions/ensure-vault-folder.function";
import { defaultGeneratorContext } from "#core/functions/default-generator-context.function";
import { generateSecret } from "#core/functions/generate-secret.function";
import { vaultChangeLine } from "#core/functions/vault-change-line.function";
import { vaultFolderState } from "#core/functions/vault-folder-state.function";
import type { VaultChange } from "#core/types/vault-change.type";
import type { VaultLayout } from "#core/types/vault-layout.type";
import type { VaultLocation } from "#core/types/vault-location.type";
import type { VaultPorts } from "#core/types/vault-ports.type";
import type { VaultProject } from "#core/types/vault-project.type";
import type { VaultRunOptions } from "#core/types/vault-run-options.type";
import type { VaultSecretSpec } from "#core/types/vault-secret-spec.type";

/** `<project>/<environment>:<path>/<name>`, a secret by names. */
const where = (location: VaultLocation, name: string): string =>
  `${location.project}/${location.environment}:${location.path === "/" ? "" : location.path}/${name}`;

/**
 * The store variables a real run needs and the job lacks, by name: the store driver's token when there is no driver,
 * and each copy's store id variable that is empty.
 */
function missingStoreAccess(layout: VaultLayout, ports: VaultPorts): string[] {
  if (layout.stores.length === 0) return [];
  const ids = [...new Set(layout.stores.map((copy) => copy.storeIdVariable))].filter(
    (variable) => (ports.env[variable] ?? "") === "",
  );
  return [
    ...(ports.store === undefined ? ["CLOUDFLARE_API_TOKEN", "CLOUDFLARE_ACCOUNT_ID"] : []),
    ...ids,
  ];
}

/**
 * Ensures the secrets of `layout`.
 *
 * @throws RunwayUnresolvedError on a real run when this product's project does not exist (run `provisionVault` first),
 *         or the layout copies into the Secrets Store and the job lacks its driver or a store id (nothing is written);
 *         or when the vault or the store refuses a call (names and statuses only).
 * @example
 * const changes = await ensureGeneratedSecrets(layout, { provisioner, store, env: process.env }, { dryRun: true, log });
 */
export async function ensureGeneratedSecrets(
  layout: VaultLayout,
  ports: VaultPorts,
  options: VaultRunOptions,
): Promise<VaultChange[]> {
  const { provisioner } = ports;
  const context = options.context ?? defaultGeneratorContext(layout.environment, layout.project);
  const changes: VaultChange[] = [];
  const note = (change: VaultChange): void => {
    changes.push(change);
    options.log(vaultChangeLine(change));
  };

  // A real run checks its store access before writing anything, so a missing id never leaves half a copy.
  const lacking = missingStoreAccess(layout, ports);
  if (!options.dryRun && lacking.length > 0)
    throw new RunwayUnresolvedError(
      `vault: the Secrets Store copies need ${lacking.join(", ")} in this job; nothing was written`,
    );

  // Projects by name and folder listings by location, each read once per run.
  const projects = new Map<string, VaultProject | undefined>();
  const projectOf = async (name: string): Promise<VaultProject | undefined> => {
    if (!projects.has(name)) projects.set(name, await provisioner.findProject(name));
    return projects.get(name);
  };
  const listings = new Map<string, Set<string>>();
  const namesAt = async (project: VaultProject, location: VaultLocation): Promise<Set<string>> => {
    const key = `${project.id}/${location.environment}:${location.path}`;
    let names = listings.get(key);
    if (names === undefined) {
      names = new Set(await provisioner.secretNames(project, location.environment, location.path));
      listings.set(key, names);
    }
    return names;
  };
  const stores = new Map<string, Set<string>>();
  const storeNames = async (storeId: string): Promise<Set<string>> => {
    let names = stores.get(storeId);
    if (names === undefined && ports.store !== undefined) {
      names = new Set(await ports.store.names(storeId));
      stores.set(storeId, names);
    }
    return names ?? new Set();
  };
  const folders = vaultFolderState(options.dryRun);

  const own = await projectOf(layout.project);
  if (own === undefined && !options.dryRun)
    throw new RunwayUnresolvedError(
      `vault: project ${layout.project} does not exist; run runway vault ensure ${layout.environment} first`,
    );

  for (const spec of layout.secrets) {
    const target = where(spec.location, spec.name);
    // 1. This product's own folder. `present` says whether the vault holds the value after this step.
    let present = own !== undefined && (await namesAt(own, spec.location)).has(spec.name);
    if (present)
      note({ kind: spec.from === undefined ? "secret" : "copy", target, status: "exists" });
    else if (spec.from === undefined) {
      const detail =
        SECRET_GENERATORS[spec.generate as keyof typeof SECRET_GENERATORS].describe(spec);
      if (options.dryRun || own === undefined)
        note({ kind: "secret", target, status: "would-create", detail });
      else {
        // The folder may be new (`runway secrets ensure` alone, or a path no layout folder named).
        for (const change of await ensureVaultFolder(
          provisioner,
          own,
          spec.location.environment,
          spec.location.path,
          folders,
        ))
          if (change.status !== "exists") note(change);
        const status = await provisioner.createSecret(
          own,
          spec.location.environment,
          spec.location.path,
          {
            name: spec.name,
            value: generateSecret(spec, context),
            comment: spec.comment ?? `made by runway secrets ensure: ${detail}`,
          },
        );
        (await namesAt(own, spec.location)).add(spec.name);
        present = true;
        note({ kind: "secret", target, status, ...(status === "created" ? { detail } : {}) });
      }
    } else present = await copyFrom(spec, spec.from, own);

    // 2. A platform secret's consumers.
    for (const consumer of spec.consumers) await copyInto(spec, consumer, present);

    // 3. The Secrets Store copies of this secret.
    for (const copy of layout.stores.filter((each) => each.secret === spec.name)) {
      const storeTarget = `store ${copy.storeName} (member ${copy.member})`;
      const storeId = ports.env[copy.storeIdVariable] ?? "";
      if (ports.store === undefined || storeId === "") {
        // Only a dry run gets here (a real run refused above): the store was not read.
        note({
          kind: "store",
          target: storeTarget,
          status: "blocked",
          detail: `not read: ${lacking.join(", ")} not set`,
        });
        continue;
      }
      const names = await storeNames(storeId);
      if (names.has(copy.storeName)) note({ kind: "store", target: storeTarget, status: "exists" });
      else if (options.dryRun || !present || own === undefined)
        note(
          present || options.dryRun
            ? {
                kind: "store",
                target: storeTarget,
                status: "would-create",
                detail: `from ${target}`,
              }
            : {
                kind: "store",
                target: storeTarget,
                status: "blocked",
                detail: `${target} holds no value yet`,
              },
        );
      else {
        let status: "created" | "exists" = "exists";
        const store = ports.store;
        const piped = await provisioner.pipeSecret(
          own,
          spec.location.environment,
          spec.location.path,
          spec.name,
          async (value) => {
            status = await store.create(storeId, copy.storeName, value);
          },
        );
        if (!piped) {
          note({
            kind: "store",
            target: storeTarget,
            status: "blocked",
            detail: `${target} is empty`,
          });
          continue;
        }
        names.add(copy.storeName);
        note({ kind: "store", target: storeTarget, status, detail: `from ${target}` });
      }
    }
  }
  return changes;

  /** Copies a `from` secret into this product's folder; answers whether the folder holds it afterwards. */
  async function copyFrom(
    spec: VaultSecretSpec,
    from: VaultLocation,
    into: VaultProject | undefined,
  ): Promise<boolean> {
    const target = where(spec.location, spec.name);
    const source = where(from, spec.name);
    const owner = await projectOf(from.project);
    const held = owner !== undefined && (await namesAt(owner, from)).has(spec.name);
    if (owner === undefined || !held) {
      note({
        kind: "copy",
        target,
        status: "blocked",
        detail:
          owner === undefined
            ? `project ${from.project} does not exist yet; its own runway vault ensure makes it`
            : `${source} is not made yet; run runway secrets ensure ${layout.environment} in ${from.project}`,
      });
      return false;
    }
    if (options.dryRun || into === undefined) {
      note({ kind: "copy", target, status: "would-create", detail: `from ${source}` });
      return false;
    }
    for (const change of await ensureVaultFolder(
      provisioner,
      into,
      spec.location.environment,
      spec.location.path,
      folders,
    ))
      if (change.status !== "exists") note(change);
    let status: "created" | "exists" = "exists";
    const piped = await provisioner.pipeSecret(
      owner,
      from.environment,
      from.path,
      spec.name,
      async (value) => {
        status = await provisioner.createSecret(
          into,
          spec.location.environment,
          spec.location.path,
          {
            name: spec.name,
            value,
            comment: `copied by runway secrets ensure from ${source}`,
          },
        );
      },
    );
    if (!piped) {
      note({ kind: "copy", target, status: "blocked", detail: `${source} is empty` });
      return false;
    }
    (await namesAt(into, spec.location)).add(spec.name);
    note({ kind: "copy", target, status, detail: `from ${source}` });
    return true;
  }

  /** Copies a platform secret into one consumer's folder, creating the folder first. */
  async function copyInto(
    spec: VaultSecretSpec,
    consumer: VaultLocation,
    present: boolean,
  ): Promise<void> {
    const target = where(consumer, spec.name);
    const source = where(spec.location, spec.name);
    const project = await projectOf(consumer.project);
    if (project === undefined) {
      note({
        kind: "copy",
        target,
        status: "blocked",
        detail: `project ${consumer.project} does not exist yet; its own runway vault ensure makes it`,
      });
      return;
    }
    // The consumer's folder chain; a dry run lists a missing one without asking about its contents.
    const chain = await ensureVaultFolder(
      provisioner,
      project,
      consumer.environment,
      consumer.path,
      folders,
    );
    for (const change of chain.filter((each) => each.status !== "exists")) note(change);
    const folderMissing = chain.some((change) => change.status === "would-create");
    if (!folderMissing && (await namesAt(project, consumer)).has(spec.name)) {
      note({ kind: "copy", target, status: "exists" });
      return;
    }
    if (options.dryRun || own === undefined) {
      note({ kind: "copy", target, status: "would-create", detail: `from ${source}` });
      return;
    }
    if (!present) {
      note({ kind: "copy", target, status: "blocked", detail: `${source} holds no value yet` });
      return;
    }
    let status: "created" | "exists" = "exists";
    const piped = await provisioner.pipeSecret(
      own,
      spec.location.environment,
      spec.location.path,
      spec.name,
      async (value) => {
        status = await provisioner.createSecret(project, consumer.environment, consumer.path, {
          name: spec.name,
          value,
          comment: `copied by runway secrets ensure from ${source} (owner ${layout.project})`,
        });
      },
    );
    if (!piped) {
      note({ kind: "copy", target, status: "blocked", detail: `${source} is empty` });
      return;
    }
    (await namesAt(project, consumer)).add(spec.name);
    note({ kind: "copy", target, status, detail: `from ${source}` });
  }
}
