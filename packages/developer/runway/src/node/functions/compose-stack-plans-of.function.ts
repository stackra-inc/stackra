/**
 * Stackra file contract:
 * Purpose: `composeStackPlansOf(root, environment, only)`, the plans of every Compose stack an environment runs
 *          (STA-3856 gap G1), in the runway's order, or of the stacks `only` names. `runway compose deploy <env>` and
 *          `stackra runway up` (G7) take them one by one into `deployCompose`.
 * Boundary: reads nothing but its arguments; names only.
 * Runtime: node
 * Governing contract: STA-3856.
 */
import { RunwayUnresolvedError } from "#core/errors/runway-unresolved.error";
import { composeStackSettingsOf } from "#core/functions/compose-stack-settings-of.function";
import { composeStacksOf } from "#core/functions/compose-stacks-of.function";
import type { ComposeStackPlan } from "#core/types/compose-stack-plan.type";
import type { RootRunway } from "#core/types/root-runway.type";
import { composeStackPlanOf } from "#node/functions/compose-stack-plan-of.function";

/**
 * Plans the environment's stacks.
 *
 * @param root - the parsed root runway.
 * @param environment - the runway environment.
 * @param only - the stack keys to keep; every stack of the environment when empty.
 * @throws RunwayUnresolvedError when `only` names a stack the environment does not run.
 * @example
 * composeStackPlansOf(root, "staging").map((plan) => plan.stack); // ["zitadel"]
 */
export function composeStackPlansOf(
  root: RootRunway,
  environment: string,
  only: readonly string[] = [],
): ComposeStackPlan[] {
  const stacks = composeStacksOf(composeStackSettingsOf(root), environment);
  const unknown = only.filter((stack) => !stacks.includes(stack));
  if (unknown.length > 0)
    throw new RunwayUnresolvedError(
      `${environment} runs no Compose stack ${unknown.join(", ")} (it runs ${stacks.join(", ") || "none"})`,
    );
  return stacks
    .filter((stack) => only.length === 0 || only.includes(stack))
    .map((stack) => composeStackPlanOf(root, stack, environment));
}
