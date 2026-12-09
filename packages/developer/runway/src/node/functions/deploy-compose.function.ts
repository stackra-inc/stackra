/**
 * Stackra file contract:
 * Purpose: `deployCompose(plan, deps)`, the entry that deploys one Compose stack to its SSH host (STA-3856 gap G1),
 *          for `runway compose deploy` and for `stackra runway up` (G7). It always prints the names first: the stack,
 *          the host alias and folder, the revision, each service's image, each secret NAME with its vault folder, and
 *          the tunnel route. Then, only with `apply`:
 *          1. reads every secret name from the vault, refusing before the host is touched when one is missing;
 *          2. reads the host's live revision and history;
 *          3. stores the revision's Compose file and names (a stored revision is left as is);
 *          4. runs `docker compose up --wait` for it, which waits for every health check;
 *          5. healthy: records it as live (history trimmed to `keep`), copies each output the vault does not hold
 *             yet (a value a service wrote, such as ZITADEL's first-instance token, `STACKRA_ZITADEL_BOOTSTRAP_TOKEN`
 *             for the identity stage) from its container into the vault by name, and makes sure of the tunnel route;
 *             unhealthy: runs the previous live revision again with its own names read afresh, leaves it recorded
 *             as live, and fails naming the services that were not healthy.
 *          A re-apply of the live revision stores nothing, runs an up that changes no container, and records the
 *          same history: `changed` is false.
 * Boundary: names, revisions and states in every line and error; a value goes from the vault reader to the host's
 *           `up` and nowhere else, and an output's value from the host's answer to the vault writer and nowhere else. Without `apply` (the `--names` dry run) it reads no vault and reaches no host.
 * Runtime: node
 * Governing contract: ADR 0173 (secrets are names); ADR 0352 (decision 3: the same steps in CI and a terminal); owner
 *                     ruling of 2026-12-09 (one Runway run does everything); STA-3856.
 */
import { RunwayComposeFailedError } from "#core/errors/runway-compose-failed.error";
import { RunwayUnresolvedError } from "#core/errors/runway-unresolved.error";
import type { ComposeStackPlan } from "#core/types/compose-stack-plan.type";
import type { ComposeStackResult } from "#core/types/compose-stack-result.type";
import type { ComposeUpResult } from "#core/types/compose-up-result.type";
import { readComposeSecrets } from "#node/functions/read-compose-secrets.function";
import type { ComposeStackDeps } from "#node/types/compose-stack-deps.type";

/**
 * Deploys `plan`, or prints its names.
 *
 * @param plan - the stack's plan (`composeStackPlanOf`).
 * @param deps - the host, vault and ingress ports, `apply`, and the logger.
 * @throws RunwayUnresolvedError when a secret name is missing from the vault, the host refuses a step, a stack
 *         with outputs has no vault writer, or a service wrote no file for an output the vault does not hold;
 *         RunwayComposeFailedError when the revision is not healthy in time (after the previous one runs again).
 * @example
 * await deployCompose(composeStackPlanOf(root, "zitadel", "staging"), { host, vault, ingress, apply: true, log });
 */
export async function deployCompose(
  plan: ComposeStackPlan,
  deps: ComposeStackDeps,
): Promise<ComposeStackResult> {
  const log = deps.log ?? (() => undefined);
  for (const line of namesOf(plan)) log(line);
  if (deps.apply !== true) {
    log(
      `names only: read no vault and reached no host; run again with --apply to deploy ${plan.stack} to ${plan.host.ssh}`,
    );
    return {
      stack: plan.stack,
      environment: plan.environment,
      revision: plan.revision,
      previous: null,
      changed: false,
      applied: false,
      outputs: plan.outputs.map(({ name }) => name),
      written: [],
    };
  }

  // A stack with outputs needs somewhere to write them; say so before the host is touched.
  if (plan.outputs.length > 0 && deps.writer === undefined)
    throw new RunwayUnresolvedError(
      `${plan.stack} writes ${plan.outputs.map(({ name }) => name).join(", ")} into the vault: pass a vault writer`,
    );
  // Every value is read before the host is touched, so a missing name changes nothing.
  const values = await readComposeSecrets(deps.vault, plan.vaultPath, plan.secrets);
  const state = await deps.host.state(plan);
  const previous = state.current;
  await deps.host.store(plan);
  log(`up ${plan.project} revision ${plan.revision} (waits up to ${plan.healthTimeoutSeconds}s)`);
  const up = await deps.host.up(plan, plan.revision, values);
  for (const line of statesOf(up)) log(line);

  if (!up.healthy) {
    const failed = unhealthyOf(up);
    // Put the previous good revision back, with its own names read afresh: they may differ from this one's.
    if (previous !== null && previous !== plan.revision) {
      log(`rolling ${plan.project} back to revision ${previous}`);
      const names = await deps.host.names(plan, previous);
      const back = await deps.host.up(
        plan,
        previous,
        await readComposeSecrets(deps.vault, plan.vaultPath, names),
      );
      for (const line of statesOf(back)) log(line);
      throw new RunwayComposeFailedError(
        "up",
        back.healthy
          ? `${plan.project} revision ${plan.revision} was not healthy (${failed}); revision ${previous} runs again`
          : `${plan.project} revision ${plan.revision} was not healthy (${failed}), and the rollback to ${previous} was not healthy either (${unhealthyOf(back)})`,
      );
    }
    throw new RunwayComposeFailedError(
      "up",
      `${plan.project} revision ${plan.revision} was not healthy (${failed}); no earlier revision to roll back to`,
    );
  }

  // Live: the revision goes last in the history, once, trimmed to the revisions kept for a rollback.
  const history = [
    ...state.history.filter((revision) => revision !== plan.revision),
    plan.revision,
  ].slice(-plan.keep);
  await deps.host.record(plan, plan.revision, history);
  const written = await copyOutputs(plan, deps, log);
  if (plan.ingress !== undefined && deps.ingress !== undefined)
    await deps.ingress.ensure(plan.ingress);
  const changed = previous !== plan.revision;
  log(
    changed
      ? `${plan.project} runs revision ${plan.revision} (was ${previous ?? "nothing"})`
      : `${plan.project} already ran revision ${plan.revision}: nothing changed`,
  );
  return {
    stack: plan.stack,
    environment: plan.environment,
    revision: plan.revision,
    previous,
    changed,
    applied: true,
    outputs: plan.outputs.map(({ name }) => name),
    written,
  };
}

/**
 * Copies each output the vault does not hold yet from its service's container into the vault, by name. An output
 * the vault holds is kept: ZITADEL writes its first-instance token once, at the first start, and a re-apply must not
 * need it again.
 *
 * @throws RunwayUnresolvedError when a service wrote no file for an output the vault does not hold.
 */
async function copyOutputs(
  plan: ComposeStackPlan,
  deps: ComposeStackDeps,
  log: (line: string) => void,
): Promise<string[]> {
  // `deployCompose` refused a stack with outputs and no writer before the host was touched.
  const writer = deps.writer;
  if (plan.outputs.length === 0 || writer === undefined) return [];
  const held = await deps.vault.read(
    plan.vaultPath,
    plan.outputs.map(({ name }) => name),
  );
  const written: string[] = [];
  for (const { name, service, file } of plan.outputs) {
    if (held.has(name)) {
      log(`  output ${name}: already in ${plan.vaultPath}, kept`);
      continue;
    }
    const value = await deps.host.read(plan, service, file);
    if (value === null || value.trim() === "")
      throw new RunwayUnresolvedError(
        `${plan.project}: ${service} wrote no ${file} for ${name}, and ${plan.vaultPath} does not hold it; check the service's first start, then deploy again`,
      );
    // The value goes from the host's answer to the vault and nowhere else.
    await writer.write(plan.vaultPath, name, value.trim());
    written.push(name);
    log(`  output ${name}: written to ${plan.vaultPath} (value not printed)`);
  }
  return written;
}

/** The names a run prints before it does anything: no value. */
function namesOf(plan: ComposeStackPlan): string[] {
  return [
    `compose stack ${plan.stack} (${plan.environment}) -> ${plan.host.ssh}:${plan.folder}, revision ${plan.revision}`,
    ...plan.services.map(({ name, image }) => `  service ${name}: ${image}`),
    ...plan.secrets.map((name) => `  secret ${name} from ${plan.vaultPath}`),
    ...plan.outputs.map(
      ({ name, service, file }) => `  output ${name} <- ${service}:${file}, to ${plan.vaultPath}`,
    ),
    ...(plan.ingress === undefined
      ? []
      : [
          `  ingress ${plan.ingress.hostname} -> ${plan.ingress.service}${plan.ingress.http2Origin ? " (HTTP/2 origin)" : ""}`,
        ]),
  ];
}

/** One line per service state. */
function statesOf(up: ComposeUpResult): string[] {
  return up.services.map(
    ({ service, state, health }) => `  ${service}: ${state}${health === "" ? "" : ` (${health})`}`,
  );
}

/** The services that were not running healthy, for an error. */
function unhealthyOf(up: ComposeUpResult): string {
  const failed = up.services
    .filter(({ state, health }) => state !== "running" || (health !== "" && health !== "healthy"))
    .map(({ service, state, health }) => `${service} ${health === "" ? state : health}`);
  return failed.length === 0 ? "the up did not finish in time" : failed.join(", ");
}
