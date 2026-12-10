/**
 * Stackra file contract:
 * Purpose: `vaultLayoutOf(root, environment)`, everything one environment of a product needs in the self-hosted vault,
 *          resolved from the root `runway.yaml`'s `vault` section (STA-3858), or undefined when the runway has none:
 *          - the project: `vault.project`, else the product key, else the runway project; the slugs a create tries are
 *            `vault.slug`, then the project name when it is five characters or more, then `<project>-vault`;
 *          - the vault environment (`vaultEnvironmentOf`): `vault.environments.<env>`, else
 *            `VAULT_DEFAULTS.environments` (`production` → `prod`), else the environment's own name;
 *          - the folders, parents first, each once: the defaults (`/runtime`, `/runtime/data`, `/runtime/deploy`),
 *            `/runtime/<member>` per Worker member, `<vault path>/migrator` per Figentra Data database of this project
 *            placed in the environment, `vault.folders`, and the folder of every secret this project holds;
 *          - the machine identities with their roles (`member` by default);
 *          - the secrets that apply to the environment (no `environments` list, or one naming it), in name order,
 *            plus the tenant root key ring (`tenant-root-keys`) when the environment selects `@stackra/tenancy`'s
 *            `secret` KeyProvider or a member binds its secret (`rootKeyRingSecretOf`, ADR 0188), and the audit chain
 *            key `STACKRA_AUDIT_CHAIN_KEY` (`hmac-key`), which @stackra/access-log refuses to run without in a deployed
 *            environment (STA-3977 F1), unless the section declares either already;
 *          - the Secrets Store copies: each declared secret a Worker member binds through `service.secretsStore`, under
 *            its store name for the environment (`secretsStoreNamesOf`).
 * Boundary: pure; names only, never a value. Consumers and `from` sources use the same vault environment, since every
 *           product maps its environments alike. A Workers target that does not parse adds no member folder and no
 *           store copy (`runway validate` reports it); an invalid store name throws, as the deploy's binding would.
 * Runtime: isomorphic
 * Governing contract: ADR 0525 (amendment of 2026-12-09); ADR 0542 (decision 8); ADR 0544 (decision 7: data logins
 *                     in the vault); ADR 0212 (amendment of 2026-12-09: keyed audit chains); STA-3796; STA-3858;
 *                     STA-3977.
 */
import { CLOUDFLARE_WORKERS_SETTINGS_SCHEMA } from "#core/constants/cloudflare-workers-settings-schema.constant";
import { VAULT_DEFAULTS } from "#core/constants/vault-defaults.constant";
import { SecretFormat } from "#core/enums/secret-format.enum";
import { parseDataDatabase } from "#core/functions/parse-data-database.function";
import { secretsStoreNamesOf } from "#core/functions/secrets-store-names-of.function";
import { rootKeyRingSecretOf } from "#core/functions/root-key-ring-secret-of.function";
import { vaultEnvironmentOf } from "#core/functions/vault-environment-of.function";
import type { RootRunway } from "#core/types/root-runway.type";
import type { VaultLayout } from "#core/types/vault-layout.type";
import type { VaultLocation } from "#core/types/vault-location.type";
import type { VaultSecretSpec } from "#core/types/vault-secret-spec.type";
import type { VaultStoreCopy } from "#core/types/vault-store-copy.type";

/** The audit chain key @stackra/access-log signs its chains with (`AccessLogConfig.chainKey`). */
const AUDIT_CHAIN_KEY = "STACKRA_AUDIT_CHAIN_KEY";

/** A Worker member key that can be a folder name. */
const FOLDER_SEGMENT = /^[a-z0-9_-]+$/;

/** Whether the vault accepts `slug` (five characters or more). */
function long(slug: string): boolean {
  return slug.length >= VAULT_DEFAULTS.minimumSlugLength;
}

/** `path` and every folder above it, without `/`. */
function chainOf(path: string): string[] {
  const parts = path.split("/").filter((part) => part !== "");
  return parts.map((_, index) => `/${parts.slice(0, index + 1).join("/")}`);
}

/**
 * The vault layout of `environment`, or undefined when the root runway declares no `vault` section.
 *
 * @throws RunwayInvalidError when a `figentra-data` resource's `data` block is invalid, or a Worker member's store name
 *         cannot be rendered for `environment`.
 * @example
 * vaultLayoutOf(root, "staging");
 * // { project: "billing", vaultEnvironment: "staging", folders: ["/runtime", "/runtime/billing", …], secrets: […] }
 */
export function vaultLayoutOf(root: RootRunway, environment: string): VaultLayout | undefined {
  const vault = root.vault;
  if (vault === undefined) return undefined;
  const project = vault.project ?? root.product?.key ?? root.project;
  const slugs = [
    ...new Set(
      [vault.slug, project, `${project}${VAULT_DEFAULTS.slugSuffix}`].filter(
        (slug): slug is string => slug !== undefined && long(slug),
      ),
    ),
  ];
  const vaultEnvironment = vaultEnvironmentOf(vault, environment);
  const at = (other: {
    readonly project: string;
    readonly path?: string | undefined;
  }): VaultLocation => ({
    project: other.project,
    environment: vaultEnvironment,
    path: other.path ?? VAULT_DEFAULTS.secretPath,
  });

  // The secrets that apply here, each resolved to its folders.
  const declaredSecrets: VaultSecretSpec[] = Object.entries(vault.secrets ?? {})
    .filter(
      ([, entry]) =>
        entry.environments === undefined || entry.environments.includes(environment as never),
    )
    .toSorted(([a], [b]) => a.localeCompare(b))
    .map(([name, entry]) => ({
      name,
      location: at({ project, path: entry.path }),
      ...(entry.generate === undefined ? {} : { generate: entry.generate }),
      ...(entry.bytes === undefined ? {} : { bytes: entry.bytes }),
      ...(entry.length === undefined ? {} : { length: entry.length }),
      ...(entry.count === undefined ? {} : { count: entry.count }),
      ...(entry.value === undefined ? {} : { value: entry.value }),
      ...(entry.comment === undefined ? {} : { comment: entry.comment }),
      scope: entry.scope,
      consumers: (entry.consumers ?? []).map(at),
      ...(entry.from === undefined ? {} : { from: at(entry.from) }),
    }));

  // Worker members: a folder each, and the store copies of the declared secrets they bind.
  const workers = CLOUDFLARE_WORKERS_SETTINGS_SCHEMA.safeParse(
    root.targets?.["cloudflare-workers"],
  );
  const members = workers.success ? Object.entries(workers.data.members) : [];

  // The tenant root key ring (ADR 0188, amendment of 2026-12-08): when the environment selects the `secret`
  // KeyProvider, or a member binds its secret, it is declared here unless the section declares it already, so
  // `runway secrets ensure` makes it once (never again: a new ring would orphan every wrapped tenant data key) and
  // copies it into the Secrets Store like any other declared secret.
  const bound = members.flatMap(([member, settings]) => {
    const store = settings.service?.secretsStore;
    return store === undefined
      ? []
      : secretsStoreNamesOf(store, environment, member).map(({ binding }) => binding);
  });
  const rootKeyRing = rootKeyRingSecretOf(root, environment, bound);
  const implied: VaultSecretSpec[] = [];
  if (rootKeyRing !== undefined)
    implied.push({
      name: rootKeyRing,
      location: at({ project }),
      generate: SecretFormat.RootKeyRing,
      comment:
        "tenant root key ring (ADR 0188); made once by runway secrets ensure, rotate by adding r2",
      scope: "product" as const,
      consumers: [],
    });
  // The audit chain key (STA-3977 F1): every deployed app with @stackra/access-log needs it, and an unused secret
  // costs nothing, so it is always declared; made once, rotated by moving it to STACKRA_AUDIT_CHAIN_KEY_PREVIOUS.
  implied.push({
    name: AUDIT_CHAIN_KEY,
    location: at({ project }),
    generate: SecretFormat.HmacKey,
    comment:
      "audit chain key (ADR 0212, STA-3977); made once, rotate by moving it to STACKRA_AUDIT_CHAIN_KEY_PREVIOUS",
    scope: "product" as const,
    consumers: [],
  });
  const secrets: VaultSecretSpec[] = [
    ...declaredSecrets,
    ...implied.filter((spec) => !declaredSecrets.some((declared) => declared.name === spec.name)),
  ].toSorted((a, b) => a.name.localeCompare(b.name));
  const declared = new Set(secrets.map((secret) => secret.name));
  const stores: VaultStoreCopy[] = members
    .toSorted(([a], [b]) => a.localeCompare(b))
    .flatMap(([member, settings]) => {
      const store = settings.service?.secretsStore;
      if (store === undefined) return [];
      return secretsStoreNamesOf(store, environment, member)
        .filter(({ binding }) => declared.has(binding))
        .map(({ binding, name }) => ({
          member,
          secret: binding,
          storeName: name,
          storeIdVariable: store.storeId,
        }))
        .toSorted((a, b) => a.secret.localeCompare(b.secret));
    });

  // Figentra Data databases of this project placed in the environment: their migrator folder.
  const data = Object.entries(root.resources ?? {}).flatMap(([resource, entry]) => {
    if (entry.engine !== "figentra-data") return [];
    const database = parseDataDatabase(
      resource,
      entry.data,
      `runway.yaml resources.${resource}.data`,
    );
    if (database.cluster[environment] === undefined || database.vault.project !== project)
      return [];
    return [`${database.vault.path}/migrator`];
  });

  const folders = [
    ...VAULT_DEFAULTS.folders,
    ...members
      .map(([member]) => member)
      .filter((member) => FOLDER_SEGMENT.test(member))
      .map((member) => `${VAULT_DEFAULTS.secretPath}/${member}`),
    ...data,
    ...(vault.folders ?? []),
    ...secrets.map((secret) => secret.location.path),
  ];
  return {
    environment,
    project,
    slugs,
    vaultEnvironment,
    // Every folder with its parents, each once; sorted, a parent always comes before its children.
    folders: [...new Set(folders.flatMap(chainOf))].toSorted(),
    identities: (vault.identities ?? []).map((identity) => ({
      name: identity.name,
      role: identity.role ?? VAULT_DEFAULTS.identityRole,
    })),
    secrets,
    stores,
  };
}
