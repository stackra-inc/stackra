/**
 * Stackra file contract:
 * Purpose: `runRunwayDeploy(context)`, the run of `stackra deploy --env <environment> [--kind <kind,…>]
 *          [--member <key,…>] [--sha <sha>] [--confirm <project>-<environment>] [--dry-run]` at a repository root:
 *          reads the root `runway.yaml` and ships the commit (the checked-out `HEAD` unless `--sha`) to every target
 *          of the environment through Runway's `deploy()` and its providers (`encore-cloud`, `eas`, `mintlify`,
 *          `cloudflare-workers`, and `compose` on this Docker host, which prints its build and up through the run's
 *          output, STA-3273). `--kind` keeps the targets of those kinds, `--member` the named Worker members.
 *          Whenever services or Workers ship, a root runway with a `vault` section first runs the vault stage
 *          (`deployVault`, STA-3858): the product's vault project, environment, folders and identity memberships, then
 *          every declared secret made once (generated, copied from its owner, copied into consumers and into the
 *          Secrets Store), create only and never overwriting; a real run that leaves a copy blocked ships nothing.
 *          Then the environment's Figentra Data targets come (`deployData`,
 *          STA-3842): each is planned against its live cluster and listed with the other targets, and a data change
 *          is written only with `--confirm <project>-<environment>` (`deployConfirmation`), typed by the owner; any
 *          other `--confirm` is a usage error. Without it the deploy shows the plan, writes nothing and ships the
 *          rest only when the data plan is empty; a refused plan ships nothing either way. A dry run prints each
 *          target's plan, the data targets' first, and exits 1 on a refused data plan. An
 *          environment whose runway declares `deploy.approval` ships only from the job behind it, proved by its
 *          GitHub OIDC token (`proveApproval`; `--approved` proves nothing, ADR 0468, STA-2100), and one deploy
 *          of an environment runs at a time on a host (`withDeployLock` over `fileDeployLock`). In a product
 *          repository (a root runway with `surfaces` or `mobile`), the web and mobile kinds ship through the
 *          product publish (`runDeployProduct`, the former `--product` path, which stays as an alias) inside the
 *          same lock, and the other kinds through `deploy()`; with `--member` the named Worker members ship through
 *          the Workers provider and the product publish does not run. A runway with `secrets.sync: on-deploy` syncs the
 *          services' secrets into Encore (`syncSecrets`, from the job's environment, where `.github/actions/
 *          secrets-decrypt` put the product's sops scope) first, inside the lock, whenever the deploy ships services,
 *          if they ship to `encore-cloud` (a `compose` environment's secrets are the host's secrets file, STA-3273),
 *          and the Workers provider reads a Worker's declared secrets the same way; a dry run prints the sync's names
 *          and writers. `--from-env` is accepted and ignored (deprecated): the job's environment is the only source.
 *          After a deploy that verified, an environment the root runway's `observability.prodWatch` watches with
 *          `afterDeploy` (the default) gets one run of the read-only production watch (`runProdWatch`, STA-3695); its
 *          faults are filed by the watch itself and never change the deploy's exit code, which already shipped.
 * Boundary: the CLI picks the providers and prints; every change is a provider's, or the data step's. Logins are each
 *           provider CLI's own (OIDC in CI), and Worker ids, vars and secrets, like the data clusters' credentials,
 *           are read from this process's environment. The vault stage and then the data step run inside the lock,
 *           after the approval and before the secret sync, so a deploy the data step stops has shipped nothing (the
 *           vault stage only adds what was missing). A dry run lists what the vault stage would create first.
 * Runtime: node
 * Governing contract: ADR 0352 (decisions 1, 3 and 6); ADR 0525 (and its amendment of 2026-12-09: Runway provisions
 *                     the vault); ADR 0544 (decision 8); STA-1921; STA-606; STA-3695; STA-3842; STA-3858.
 */
import { tmpdir } from "node:os";
import { join } from "node:path";

import {
  deploy,
  deployConfirmation,
  deployTargets,
  DeployKind,
  prodWatchPlan,
  RunwayEnvironment,
  surfaceHosts,
  withDeployLock,
} from "@stackra/runway";
import {
  deployData,
  deployVault,
  fileDeployLock,
  readRunway,
  readRunways,
  runProgram,
  syncSecrets,
} from "@stackra/runway/node";

import { probeHosts } from "#node/doctor/functions/probe-hosts.function";
import { CliUsageError } from "#node/errors/cli-usage.error";
import { runDeployProduct } from "#node/product/functions/run-deploy-product.function";
import { runProdWatch } from "#node/prod-watch/functions/run-prod-watch.function";
import { printDeployResults } from "#node/runway-deploy/functions/print-deploy-results.function";
import { proveApproval } from "#node/runway-deploy/functions/prove-approval.function";
import { runwayProviders } from "#node/runway-deploy/functions/runway-providers.function";
import type { CliContext } from "#node/types/cli-context.type";

/** Where the deploy locks of this host live. */
const LOCKS = join(tmpdir(), "stackra-runway-locks");

/** A comma list; empty counts as missing. */
function list(value: string | boolean | undefined): string[] | undefined {
  const items =
    typeof value === "string"
      ? value
          .split(",")
          .map((item) => item.trim())
          .filter((item) => item !== "")
      : [];
  return items.length === 0 ? undefined : items;
}

/**
 * Deploys the commit to the environment's targets and resolves with the exit code.
 *
 * @throws CliUsageError when the environment or a kind is missing or unknown, or `--confirm` is not
 *         `<project>-<environment>`.
 * @throws CliUsageError when the environment declares an approval the job's OIDC token does not prove.
 * @throws RunwayLockedError when another deploy of the environment holds this host's lock.
 * @throws RunwayUnresolvedError when the secret sync cannot read or write a value, the job lacks a data cluster's
 *         admin URL, or a runway with a `vault` section runs without the vault's credentials; nothing has shipped then.
 * @throws RunwayDeployFailedError at the first target that does not verify.
 * @example
 * await runRunwayDeploy({ ...context, values: { env: "production", kind: "web", member: "registry" } });
 * await runRunwayDeploy({ ...context, values: { env: "staging", confirm: "pay-staging" } }); // applies data changes
 */
export async function runRunwayDeploy(context: CliContext): Promise<number> {
  const { cwd, io, values } = context;
  const environment = values["env"];
  const environments = Object.values(RunwayEnvironment) as string[];
  if (typeof environment !== "string" || !environments.includes(environment))
    throw new CliUsageError(`name the environment: --env <${environments.join("|")}>`);
  const kinds = list(values["kind"]);
  const known = Object.values(DeployKind) as string[];
  const unknown = kinds?.filter((kind) => !known.includes(kind)) ?? [];
  if (unknown.length > 0)
    throw new CliUsageError(`unknown --kind ${unknown.join(", ")}: one of ${known.join(", ")}`);

  if (values["from-env"] === true)
    io.err(
      "--from-env is deprecated and ignored: the secret sync always reads the job's environment\n",
    );
  const root = readRunway(join(cwd, "runway.yaml"), "root");
  // STA-3842: the owner's words before the deploy writes Figentra Data changes, checked before anything runs.
  const confirmation = deployConfirmation(root, environment);
  const confirm = values["confirm"];
  if (confirm !== undefined && confirm !== confirmation)
    throw new CliUsageError(
      `--confirm repeats the project and environment the data changes go to: --confirm ${confirmation}`,
    );
  const members = list(values["member"]);
  // The compose provider's build and up print their progress through the run's output (STA-3273).
  const providers = runwayProviders(root, cwd, members, (line) => io.out(`${line}\n`));
  const sha =
    typeof values["sha"] === "string"
      ? values["sha"]
      : (await runProgram("git", ["rev-parse", "HEAD"], { cwd })).trim();
  // A product's web surfaces and mobile apps ship through the product publish (edge KV, R2, EAS submit), not a
  // Runway provider; every other kind goes through `deploy()` (STA-1972). `--member` names Worker members, which ship
  // through the Workers provider, so it never starts the product publish nor asks for its facts.
  const productKinds = (
    members !== undefined
      ? []
      : [
          ...(root.surfaces === undefined ? [] : [DeployKind.Web]),
          ...(root.mobile === undefined ? [] : [DeployKind.Mobile]),
        ]
  ).filter((kind) => kinds === undefined || kinds.includes(kind));
  const only = (kinds ?? (Object.values(DeployKind) as string[])).filter(
    (kind) => !(productKinds as string[]).includes(kind),
  ) as DeployKind[];
  const product = productKinds.length === 0 ? undefined : productContext(context, productKinds);
  // ADR 0173: the services' secrets reach Encore before the services that read them ship. Only an environment whose
  // services ship to `encore-cloud` has an Encore app to write to: a `compose` environment reads its secrets file on
  // the host (`stackra runway compose secrets`), so the sync would fail there before anything shipped (STA-3273).
  // Asked only when the sync is on and services ship, as `deploy()` reads the targets then too.
  const servicesToEncore = () =>
    deployTargets(root, environment as RunwayEnvironment).some(
      (target) => target.kind === DeployKind.Services && target.destination === "encore-cloud",
    );
  const sync = (dryRun: boolean) =>
    root.secrets?.sync === "on-deploy" && only.includes(DeployKind.Services) && servicesToEncore()
      ? syncSecrets({
          environment,
          runways: readRunways(cwd),
          repository: cwd,
          dryRun,
          log: (line) => io.out(`${line}\n`),
        })
      : Promise.resolve();
  // STA-3858: services and Workers read the vault's secrets, and the data step writes logins into its folders, so the
  // vault stage (project, folders, identities, declared secrets) runs first whenever they ship.
  const vault = (dryRun: boolean) =>
    only.includes(DeployKind.Services) || only.includes(DeployKind.Web)
      ? deployVault({
          runway: root,
          environment,
          dryRun,
          // a `vault.deploy: false` section (a CI project's, STA-4008) is run by `runway vault|secrets ensure` only
          deploy: true,
          log: (line) => io.out(`${line}\n`),
        })
      : Promise.resolve(undefined);
  // ADR 0544 decision 8 (STA-3842): services and Workers read Figentra Data, so whenever they ship, the environment's
  // data targets are planned first, and a data change is written only with the owner's --confirm.
  const data = (dryRun: boolean) =>
    only.includes(DeployKind.Services) || only.includes(DeployKind.Web)
      ? deployData({
          repository: cwd,
          runway: root,
          environment,
          confirmed: confirm === confirmation,
          dryRun,
          log: (line) => io.out(`${line}\n`),
        })
      : Promise.resolve(undefined);

  if (values["dry-run"] === true) {
    await vault(true);
    const planned = await data(true);
    await sync(true);
    for (const target of deployTargets(root, environment as RunwayEnvironment)) {
      if (!only.includes(target.kind)) continue;
      const provider = providers.find((candidate) => candidate.destination === target.destination);
      io.out(
        `${target.id} → ${target.destination}${provider === undefined ? " (no provider)" : ""}\n`,
      );
      for (const step of provider?.plan(target, sha) ?? [])
        io.out(`  ${step.cwd ?? "."}$ ${[step.command, ...step.args].join(" ")}\n`);
    }
    const code = product === undefined ? 0 : await runDeployProduct(product);
    // A refused data plan stops the deploy itself, so its dry run fails too.
    if (planned?.stop === undefined) return code;
    io.out(`${planned.stop}\n`);
    return 1;
  }

  // ADR 0468: an environment with an approval ships only from the job behind it, proved by its OIDC token.
  await proveApproval(root, environment, "deploys");
  // One deploy of an environment at a time on this host; the caller workflow's concurrency group serialises runners.
  const outcome = await withDeployLock(
    root,
    environment as RunwayEnvironment,
    fileDeployLock(LOCKS),
    async () => {
      // The vault stage comes first: it only adds what is missing, and a blocked copy stops the deploy here.
      const vaulted = await vault(false);
      if (vaulted?.stop !== undefined)
        return { code: 1, results: [], data: undefined, vault: vaulted };
      // The data step comes next, so a deploy it stops has shipped nothing.
      const planned = await data(false);
      if (planned?.stop !== undefined) return { code: 1, results: [], data: planned };
      await sync(false);
      if (product !== undefined) {
        const code = await runDeployProduct(product);
        if (code !== 0) return { code, results: [], data: planned };
      }
      const results =
        only.length === 0
          ? []
          : await deploy(root, environment as RunwayEnvironment, sha, providers, only);
      return { code: 0, results, data: planned };
    },
  );
  printDeployResults(io, outcome.results, { sha, outcomes: outcome.data?.outcomes ?? [] });
  if (outcome.data?.stop !== undefined) io.out(`${outcome.data.stop}\n`);
  if ("vault" in outcome && outcome.vault?.stop !== undefined) io.out(`${outcome.vault.stop}\n`);
  if (outcome.code !== 0) return outcome.code;
  if (productKinds.includes(DeployKind.Web)) {
    // Per-host serving test (STA-267): every host of the host map must answer TLS after the product publish.
    const hosts = surfaceHosts(root, environment as RunwayEnvironment);
    const failed = (await probeHosts(hosts)).filter((probe) => !probe.ok);
    for (const probe of failed)
      io.out(`${probe.host} ${probe.address || "no address"} does not serve\n`);
    if (failed.length > 0) return 1;
  }
  // STA-3695: the production watch runs once after a deploy of a watched environment. It files its own faults (one
  // issue per fault) and reports here; the deploy already shipped, so the watch never changes the exit code.
  if (prodWatchPlan(root, environment)?.afterDeploy === true)
    await runProdWatch(root, environment, { cwd, log: (line) => io.out(`${line}\n`) });
  return 0;
}

/** The context of the product publish for `kinds` (web, mobile): the same flags, scoped to those kinds. */
function productContext(context: CliContext, kinds: readonly DeployKind[]): CliContext {
  const web = kinds.includes(DeployKind.Web);
  const mobile = kinds.includes(DeployKind.Mobile);
  return {
    ...context,
    values: {
      ...context.values,
      product: true,
      ...(web && !mobile ? { "surfaces-only": true } : {}),
      ...(mobile && !web ? { "mobile-only": true } : {}),
    },
  };
}
