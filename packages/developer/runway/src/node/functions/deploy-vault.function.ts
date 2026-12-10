/**
 * Stackra file contract:
 * Purpose: `deployVault(options, portsOf?)`, the vault stage of one Runway run (STA-3858; gaps G3 and G4 of the OS
 *          identity staging plan): from the root runway's `vault` section (`vaultLayoutOf`), it
 *          1. provisions the project, its environment, folders and machine identities (`provisionVault`);
 *          2. makes every declared secret exist once, copies platform secrets into their consumers and fills the
 *             Secrets Store copies the Worker members bind (`ensureGeneratedSecrets`).
 *          `stackra deploy --env <env>` runs it before the data step, `runway vault ensure` runs step 1 and
 *          `runway secrets ensure` step 2; `stackra runway up` (G7) calls it as one stage. A dry run (`--names`) lists
 *          what it would create. A runway with no `vault` section runs nothing and lets the deploy go on; nor does one
 *          with `deploy: false` when `stackra deploy` runs it (`options.deploy`; a CI project's section, STA-4008).
 *          `options.rotate` names the secrets `runway secrets ensure --rotate` makes anew.
 * Boundary: create only, idempotent, never deleting or overwriting; names only in every line. The vault credentials
 *           are checked by name before any call: a real run refuses without them, naming the variables; a dry run then
 *           lists the declared layout instead. A real run that leaves a secret blocked (a copy whose owner has not made
 *           it) answers `stop`, since a Worker refuses an empty binding at boot.
 * Runtime: node
 * Governing contract: ADR 0525 (amendments of 2026-12-09); ADR 0542 (decision 8); ADR 0173; STA-3858; STA-4008.
 */
import { RunwayUnresolvedError } from "#core/errors/runway-unresolved.error";
import { ensureGeneratedSecrets } from "#core/functions/ensure-generated-secrets.function";
import { provisionVault } from "#core/functions/provision-vault.function";
import { vaultChangeLine } from "#core/functions/vault-change-line.function";
import { vaultLayoutOf } from "#core/functions/vault-layout-of.function";
import type { VaultChange } from "#core/types/vault-change.type";
import type { VaultLayout } from "#core/types/vault-layout.type";
import type { VaultPorts } from "#core/types/vault-ports.type";
import { vaultPortsOf } from "#node/functions/vault-ports-of.function";
import type { DeployVaultOptions } from "#node/types/deploy-vault-options.type";
import type { DeployVaultReport } from "#node/types/deploy-vault-report.type";

/** Each credential the provisioner reads: the provisioning name first, then the job's. */
const CREDENTIALS: readonly (readonly [string, string])[] = [
  ["INFISICAL_PROVISION_API_URL", "INFISICAL_API_URL"],
  ["INFISICAL_PROVISION_CLIENT_ID", "INFISICAL_CLIENT_ID"],
  ["INFISICAL_PROVISION_CLIENT_SECRET", "INFISICAL_CLIENT_SECRET"],
];

/** The credentials the job lacks, by name (`INFISICAL_API_URL`). */
function missingCredentials(env: Readonly<Record<string, string | undefined>>): string[] {
  return CREDENTIALS.filter(
    ([first, second]) => (env[first] ?? "") === "" && (env[second] ?? "") === "",
  ).map(([, second]) => second);
}

/** A dry run that cannot read the vault: the declared layout, each object listed as not read. */
function declaredChanges(layout: VaultLayout, steps: readonly string[]): VaultChange[] {
  const at = `${layout.project}/${layout.vaultEnvironment}`;
  const project: VaultChange[] = [
    { kind: "project", target: layout.project, status: "would-create", detail: "not read" },
    ...layout.folders.map((folder): VaultChange => ({
      kind: "folder",
      target: `${at}:${folder}`,
      status: "would-create",
      detail: "not read",
    })),
    ...layout.identities.map((identity): VaultChange => ({
      kind: "identity",
      target: `${identity.name} as ${identity.role} on ${layout.project}`,
      status: "would-create",
      detail: "not read",
    })),
  ];
  const secrets: VaultChange[] = [
    ...layout.secrets.map((secret): VaultChange => ({
      kind: secret.from === undefined ? "secret" : "copy",
      target: `${at}:${secret.location.path}/${secret.name}`,
      status: "would-create",
      detail: "not read",
    })),
    ...layout.stores.map((copy): VaultChange => ({
      kind: "store",
      target: `store ${copy.storeName} (member ${copy.member})`,
      status: "would-create",
      detail: "not read",
    })),
  ];
  return [
    ...(steps.includes("project") ? project : []),
    ...(steps.includes("secrets") ? secrets : []),
  ];
}

/**
 * Runs the vault stage of `options.environment`.
 *
 * @param portsOf - builds the drivers (`vaultPortsOf` over `options.env` by default; a test passes memory drivers).
 * @throws RunwayInvalidError when the `vault` section, a `figentra-data` resource or a store name is invalid.
 * @throws RunwayUnresolvedError on a real run whose job lacks the vault credentials (before any call), or the store
 *         access its copies need (before any write); or when the vault or the store refuses a call.
 * @example
 * const vault = await deployVault({ runway: root, environment: "staging", dryRun: false, log: console.log });
 * if (vault.stop !== undefined) console.log(vault.stop); // ship nothing
 */
export async function deployVault(
  options: DeployVaultOptions,
  portsOf: (env: Readonly<Record<string, string | undefined>>) => VaultPorts = vaultPortsOf,
): Promise<DeployVaultReport> {
  const { environment, log } = options;
  const steps = options.steps ?? ["project", "secrets"];
  const layout = vaultLayoutOf(options.runway, environment);
  if (layout === undefined) return { changes: [] };
  // `deploy: false` (STA-4008): the section is a CI project's, run by `runway vault|secrets ensure` only.
  if (options.deploy === true && options.runway.vault?.deploy === false) {
    log(
      `${environment}/vault/${layout.project}: skipped (vault.deploy: false; run runway vault ensure and runway secrets ensure)`,
    );
    return { changes: [] };
  }
  const env = options.env ?? process.env;
  log(
    `${environment}/vault/${layout.project} → vault (${layout.project}/${layout.vaultEnvironment})`,
  );

  const missing = missingCredentials(env);
  if (missing.length > 0) {
    if (!options.dryRun)
      throw new RunwayUnresolvedError(
        `vault: ${missing.join(", ")} not set in this job; the vault stage creates the project, folders and secrets before anything ships`,
      );
    const changes = declaredChanges(layout, steps);
    for (const change of changes) log(`  ${vaultChangeLine(change)}`);
    const unread = `${missing.join(", ")} not set in this job, so the vault was not read`;
    log(`  not read: ${unread}`);
    return { project: layout.project, changes, unread };
  }

  const ports = portsOf(env);
  const run = {
    dryRun: options.dryRun,
    log: (line: string) => log(`  ${line}`),
    ...(options.context === undefined ? {} : { context: options.context }),
    ...(options.rotate === undefined ? {} : { rotate: options.rotate }),
  };
  const changes: VaultChange[] = [
    ...(steps.includes("project") ? await provisionVault(layout, ports.provisioner, run) : []),
    ...(steps.includes("secrets") ? await ensureGeneratedSecrets(layout, ports, run) : []),
  ];
  const blocked = changes.filter((change) => change.status === "blocked");
  if (options.dryRun || blocked.length === 0) return { project: layout.project, changes };
  return {
    project: layout.project,
    changes,
    stop: `vault: ${blocked.length} secret copy(ies) blocked (${blocked.map((change) => change.target).join(", ")}), so the deploy ships nothing`,
  };
}
