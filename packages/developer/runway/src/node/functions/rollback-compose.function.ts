/**
 * Stackra file contract:
 * Purpose: `rollbackCompose(plan, deps)`, the rollback of one Compose stack to the good revision before the live one
 *          (STA-3856 gap G1), for `runway compose deploy --rollback`: it reads that revision's own secret names from
 *          the host, their values from the vault, runs `docker compose up --wait` for it, and when it is healthy
 *          records it as live with the history cut after it, so a second rollback steps one revision further back.
 *          When it is not healthy, the live revision is started again and stays recorded.
 * Boundary: names, revisions and states in every line and error; a value goes from the vault reader to the host's
 *           `up` only. Without `apply` it prints what it would do and touches nothing beyond reading the host's
 *           revisions (names only). Only revisions still stored on the host (`keep`) can be gone back to.
 * Runtime: node
 * Governing contract: ADR 0173; ADR 0159 (data goes forward: a rollback runs older containers on the same volumes, so
 *                     a stack whose newer revision migrated its data must say whether the older one can read it);
 *                     STA-3856.
 */
import { RunwayComposeFailedError } from "#core/errors/runway-compose-failed.error";
import { RunwayUnresolvedError } from "#core/errors/runway-unresolved.error";
import type { ComposeStackPlan } from "#core/types/compose-stack-plan.type";
import type { ComposeStackResult } from "#core/types/compose-stack-result.type";
import { readComposeSecrets } from "#node/functions/read-compose-secrets.function";
import type { ComposeStackDeps } from "#node/types/compose-stack-deps.type";

/**
 * Rolls `plan`'s stack back one good revision.
 *
 * @param plan - the stack's plan (its host, folder, project and vault folder are used; its revision is not).
 * @param deps - the host and vault ports, `apply`, and the logger.
 * @throws RunwayUnresolvedError when there is no earlier good revision; RunwayComposeFailedError when the earlier
 *         revision is not healthy (the live revision is then started again and its record left as it was).
 * @example
 * await rollbackCompose(composeStackPlanOf(root, "zitadel", "staging"), { host, vault, apply: true, log });
 */
export async function rollbackCompose(
  plan: ComposeStackPlan,
  deps: ComposeStackDeps,
): Promise<ComposeStackResult> {
  const log = deps.log ?? (() => undefined);
  const state = await deps.host.state(plan);
  const at = state.current === null ? -1 : state.history.lastIndexOf(state.current);
  const target = at > 0 ? state.history[at - 1] : undefined;
  if (state.current === null || target === undefined)
    throw new RunwayUnresolvedError(
      `${plan.project} on ${plan.host.ssh} has no good revision before ${state.current ?? "nothing"} to roll back to`,
    );
  log(`roll ${plan.project} back from revision ${state.current} to ${target}`);
  if (deps.apply !== true) {
    log("names only: ran nothing; run again with --apply to roll back");
    return {
      stack: plan.stack,
      environment: plan.environment,
      revision: target,
      previous: state.current,
      changed: false,
      applied: false,
      outputs: plan.outputs.map(({ name }) => name),
      written: [],
    };
  }
  const names = await deps.host.names(plan, target);
  const up = await deps.host.up(
    plan,
    target,
    await readComposeSecrets(deps.vault, plan.vaultPath, names),
  );
  for (const { service, state: running, health } of up.services)
    log(`  ${service}: ${running}${health === "" ? "" : ` (${health})`}`);
  if (!up.healthy) {
    // Put the live revision back, so the stack is left as it was found.
    const current = state.current;
    const back = await deps.host.up(
      plan,
      current,
      await readComposeSecrets(deps.vault, plan.vaultPath, await deps.host.names(plan, current)),
    );
    throw new RunwayComposeFailedError(
      "rollback",
      `${plan.project} revision ${target} was not healthy; revision ${current} ${back.healthy ? "runs again" : "was started again but is not healthy either"}`,
    );
  }
  await deps.host.record(plan, target, state.history.slice(0, at));
  log(`${plan.project} runs revision ${target} again`);
  return {
    stack: plan.stack,
    environment: plan.environment,
    revision: target,
    previous: state.current,
    changed: true,
    applied: true,
    outputs: plan.outputs.map(({ name }) => name),
    written: [],
  };
}
