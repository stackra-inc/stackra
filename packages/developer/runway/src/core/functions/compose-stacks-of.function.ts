/**
 * Stackra file contract:
 * Purpose: `composeStacksOf(settings, environment)`, the keys of the Compose stacks an environment runs (STA-3856 gap
 *          G1), in the runway's order, so `runway compose deploy <env>` and `runway up` (G7) deploy each one.
 * Boundary: pure; reads the parsed settings only.
 * Runtime: isomorphic
 * Governing contract: STA-3856.
 */
import type { ComposeStackSettings } from "#core/types/compose-stack-settings.type";

/**
 * The stacks whose `environments` list `environment`.
 *
 * @param settings - the parsed Compose hosts and stacks (`composeStackSettingsOf`).
 * @param environment - the runway environment.
 * @example
 * composeStacksOf(settings, "staging"); // ["zitadel"]
 */
export function composeStacksOf(settings: ComposeStackSettings, environment: string): string[] {
  return Object.entries(settings.stacks)
    .filter(([, stack]) => stack.environments.includes(environment))
    .map(([key]) => key);
}
