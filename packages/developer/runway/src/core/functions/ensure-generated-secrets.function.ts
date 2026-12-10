/**
 * Stackra file contract:
 * Purpose: `ensureGeneratedSecrets(layout, ports, options)`, gap G3 of the OS identity staging plan (STA-3858): makes
 *          every secret the environment declares exist, once, without a person handling a value. For each secret, in
 *          name order:
 *          1. its folder (this product's, or the project the entry names, such as a CI project; STA-4008): a `generate`
 *             secret is made by its format (`generateSecret`) and created when the name is absent, or made anew when
 *             the run names it in `rotate` (`--rotate`, checked for every name before anything is written); a key
 *             pair's public half is stored beside it as `<NAME>_PUBLIC_KEY` and printed with the events key id to
 *             publish it under; a `digest: sha256` secret's hash is printed (never the value); a `from` secret is piped
 *             from the owning product's folder when the owner holds it, and is `blocked` (naming the owner) when it
 *             does not yet;
 *          2. a `scope: platform` secret is piped into each consumer's folder that lacks it (the folder is created
 *             first); a consumer project that does not exist yet is `blocked`, as its own `vault ensure` makes it;
 *          3. each Secrets Store copy of the secret (a Worker member's binding) is created under its store name when the
 *             store lacks it.
 *          A dry run (`--names`) reads names only and lists what would be created.
 * Boundary: create only, never overwrite, except a name the operator lists in `rotate`: a name already in a folder or a
 *           store is `exists` and is not replaced, and a create that races another run answers `exists`. A stored value
 *           is read only to derive what is public (a key pair's missing public half) or a digest, inside `pipeSecret`. A value is made in memory, written
 *           straight to the vault, then dropped; copies read it from the vault through `pipeSecret`, whose callback
 *           writes it at once. No line, error or answer carries a value or its length. A real run whose layout needs
 *           the store refuses, before it writes anything, when the job has no Secrets Store driver or store id.
 * Runtime: isomorphic
 * Governing contract: ADR 0525 (amendment of 2026-12-09); ADR 0542 (decision 8); ADR 0173; the reference script
 *                     platform/hosts/vault/scripts/billing-staging-runtime-secrets.mjs (2026-12-09); STA-3858; STA-4008.
 */
import { SECRET_GENERATORS } from "#core/constants/secret-generators.constant";
import { SecretFormat } from "#core/enums/secret-format.enum";
import { RunwayUnresolvedError } from "#core/errors/runway-unresolved.error";
import { ed25519PublicKeyOf } from "#core/functions/ed25519-public-key-of.function";
import { ensureVaultFolder } from "#core/functions/ensure-vault-folder.function";
import { defaultGeneratorContext } from "#core/functions/default-generator-context.function";
import { generateSecret } from "#core/functions/generate-secret.function";
import { sha256Hex } from "#core/functions/sha256-hex.function";
import { vaultChangeLine } from "#core/functions/vault-change-line.function";
import { vaultFolderState } from "#core/functions/vault-folder-state.function";
import type { GeneratedSecret } from "#core/types/generated-secret.type";
import type { SecretGeneratorContext } from "#core/types/secret-generator-context.type";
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

/** The suffix of a key pair's public half, stored beside the private key. */
const PUBLIC_KEY_SUFFIX = "_PUBLIC_KEY";

/**
 * The formats `--rotate` may make anew: random keys, passwords and key pairs. A tenant root key ring would orphan every
 * wrapped tenant key, a key id or public id names something that exists, and a literal is configuration.
 */
const ROTATABLE: ReadonlySet<SecretFormat> = new Set<SecretFormat>([
  SecretFormat.Random32,
  SecretFormat.HmacKey,
  SecretFormat.RotationSlot,
  SecretFormat.KeySet,
  SecretFormat.Password,
  SecretFormat.Ed25519KeyPair,
]);

/** Why `--rotate name` is refused for `layout`, or undefined when it may run. */
function rotationRefusal(layout: VaultLayout, name: string): string | undefined {
  const specs = layout.secrets.filter((spec) => spec.name === name);
  if (specs.length === 0) return `${name} is not declared for ${layout.environment}`;
  if (specs.some((spec) => spec.from !== undefined))
    return "it is copied from its owner, whose run rotates it";
  const fixed = specs.find((spec) => !ROTATABLE.has(spec.generate as SecretFormat));
  if (fixed !== undefined) return `a ${fixed.generate ?? "copied"} value is made once, never anew`;
  if (
    specs.some((spec) => spec.consumers.length > 0) ||
    layout.stores.some((copy) => copy.secret === name)
  )
    return "its copies (consumers or the Secrets Store) would keep the old value";
  return undefined;
}

/**
 * The key id a producer lists a new events key under: `<project>-<environment>-<YYYYMM>` (`os-staging-202612`), the
 * kebab-case form `events.keys[].id` takes.
 */
function eventsKeyIdOf(layout: VaultLayout, context: SecretGeneratorContext): string {
  const now = context.now();
  return `${layout.project}-${layout.environment}-${now.getUTCFullYear()}${String(now.getUTCMonth() + 1).padStart(2, "0")}`;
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

  // `--rotate` (STA-4008): every named secret is checked before anything is written.
  const rotating = new Set(options.rotate ?? []);
  for (const name of rotating) {
    const why = rotationRefusal(layout, name);
    if (why !== undefined)
      throw new RunwayUnresolvedError(
        `vault: --rotate ${name} is refused: ${why}; nothing was written`,
      );
  }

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
    // The project that holds it: this product's own, or the one the entry names (a CI project, STA-4008).
    const home =
      spec.location.project === layout.project ? own : await projectOf(spec.location.project);
    // 1. Its own folder. `present` says whether the vault holds the value after this step.
    let present = home !== undefined && (await namesAt(home, spec.location)).has(spec.name);
    if (spec.from !== undefined) {
      if (present) note({ kind: "copy", target, status: "exists" });
      else present = await copyFrom(spec, spec.from, own);
    } else present = await makeOwn(spec, home, present);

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
      else if (options.dryRun || !present || home === undefined)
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
          home,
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

  /**
   * Makes a generated secret in its folder when absent, or anew on `--rotate`; then a key pair's public half and a
   * digest. Answers whether the folder holds a value afterwards.
   */
  async function makeOwn(
    spec: VaultSecretSpec,
    home: VaultProject | undefined,
    held: boolean,
  ): Promise<boolean> {
    const target = where(spec.location, spec.name);
    const detail =
      SECRET_GENERATORS[spec.generate as keyof typeof SECRET_GENERATORS].describe(spec);
    const renew = held && rotating.has(spec.name);
    if (held && !renew) {
      note({ kind: "secret", target, status: "exists" });
      if (!options.dryRun && home !== undefined) await afterValue(spec, home, undefined);
      return true;
    }
    if (options.dryRun) {
      note({
        kind: "secret",
        target,
        status: "would-create",
        detail: renew ? `made anew on --rotate: ${detail}` : detail,
      });
      return held;
    }
    if (home === undefined) {
      // A real run refused above when this product's own project is missing; another project is not this run's to make.
      note({
        kind: "secret",
        target,
        status: "blocked",
        detail: `project ${spec.location.project} does not exist; create it (or run runway vault ensure in its own runway) first`,
      });
      return false;
    }
    // The folder may be new (`runway secrets ensure` alone, a path no layout folder named, or another project).
    for (const change of await ensureVaultFolder(
      provisioner,
      home,
      spec.location.environment,
      spec.location.path,
      folders,
    ))
      if (change.status !== "exists") note(change);
    const made = await generateSecret(spec, context);
    const secret = {
      name: spec.name,
      value: made.value,
      comment: spec.comment ?? `made by runway secrets ensure: ${detail}`,
    };
    if (renew) {
      const status = await provisioner.replaceSecret(
        home,
        spec.location.environment,
        spec.location.path,
        secret,
      );
      note({
        kind: "secret",
        target,
        status: status === "replaced" ? "replaced" : "blocked",
        detail,
      });
    } else {
      const status = await provisioner.createSecret(
        home,
        spec.location.environment,
        spec.location.path,
        secret,
      );
      note({ kind: "secret", target, status, ...(status === "created" ? { detail } : {}) });
      // A create that raced another run kept the other run's value: the halves and digest below must read that one.
      if (status === "exists") {
        (await namesAt(home, spec.location)).add(spec.name);
        await afterValue(spec, home, undefined);
        return true;
      }
    }
    (await namesAt(home, spec.location)).add(spec.name);
    await afterValue(spec, home, made);
    return true;
  }

  /**
   * After a generated value exists: a key pair's public half beside it (made or replaced with the value, derived from
   * the stored private key when an older run left it out), printed since it is public; and a `digest: sha256` secret's
   * hash, never its value. `made` is the value this run wrote, undefined when the vault already held it.
   */
  async function afterValue(
    spec: VaultSecretSpec,
    home: VaultProject,
    made: GeneratedSecret | undefined,
  ): Promise<void> {
    const { environment, path } = spec.location;
    if (spec.generate === SecretFormat.Ed25519KeyPair) {
      const name = `${spec.name}${PUBLIC_KEY_SUFFIX}`;
      const target = where(spec.location, name);
      const names = await namesAt(home, spec.location);
      let publicKey = made?.publicKey;
      let status: "created" | "exists" | "replaced" | "missing" = "exists";
      if (publicKey !== undefined) {
        const companion = { name, value: publicKey, comment: `public half of ${spec.name}` };
        status = names.has(name)
          ? await provisioner.replaceSecret(home, environment, path, companion)
          : await provisioner.createSecret(home, environment, path, companion);
      } else if (names.has(name))
        await provisioner.pipeSecret(home, environment, path, name, async (value) => {
          publicKey = value;
        });
      else {
        await provisioner.pipeSecret(home, environment, path, spec.name, async (value) => {
          publicKey = await ed25519PublicKeyOf(value);
        });
        if (publicKey !== undefined)
          status = await provisioner.createSecret(home, environment, path, {
            name,
            value: publicKey,
            comment: `public half of ${spec.name}, derived from the stored key`,
          });
      }
      names.add(name);
      note({
        kind: "public-key",
        target,
        status: publicKey === undefined || status === "missing" ? "blocked" : status,
        detail:
          publicKey === undefined
            ? `${spec.name} is empty`
            : `publish in the producer's events.keys: { id: ${eventsKeyIdOf(layout, context)}, publicKey: ${publicKey} }`,
      });
    }
    if (spec.digest === "sha256") {
      let digest = made === undefined ? undefined : await sha256Hex(made.value);
      if (digest === undefined)
        await provisioner.pipeSecret(home, environment, path, spec.name, async (value) => {
          digest = await sha256Hex(value);
        });
      note({
        kind: "digest",
        target: where(spec.location, spec.name),
        status: digest === undefined ? "blocked" : "read",
        detail: digest === undefined ? `${spec.name} is empty` : `sha256 ${digest}`,
      });
    }
  }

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
