/**
 * Stackra file contract:
 * Purpose: `composeStackPlanOf(root, stack, environment)`, the plan `deployCompose` runs for one Compose stack in one
 *          environment (STA-3856 gap G1): the stack rendered from the root runway (`composeStackSettingsOf`,
 *          `composeStackRenderOf`), its Compose file as YAML and the revision, the first 12 hex digits of that text's
 *          SHA-256. The same runway gives the same text and so the same revision, which is what makes a re-apply
 *          idempotent.
 * Boundary: reads nothing but its arguments; no value, only names (the text holds `${NAME:?…}` references). The YAML
 *           writer keeps the document's key order and never folds a line, so the text, and the revision, are stable.
 * Runtime: node
 * Governing contract: the Compose specification; ADR 0173; STA-3856.
 */
import { createHash } from "node:crypto";

import { stringify } from "yaml";

import { composeStackRenderOf } from "#core/functions/compose-stack-render-of.function";
import { composeStackSettingsOf } from "#core/functions/compose-stack-settings-of.function";
import type { ComposeStackPlan } from "#core/types/compose-stack-plan.type";
import type { RootRunway } from "#core/types/root-runway.type";

/** The header every stored Compose file starts with, so a reader on the host knows who wrote it. */
const HEADER =
  "# Written by `runway compose deploy` (Stackra Runway). Edit runway.yaml, not this file.\n";

/**
 * Plans one stack in one environment.
 *
 * @param root - the parsed root runway.
 * @param stack - the stack's key in `targets.compose.stacks`.
 * @param environment - the runway environment; the stack must list it.
 * @throws RunwayInvalidError when the Compose hosts or stacks are invalid; RunwayUnresolvedError when the stack is
 *         unknown or does not run in `environment`.
 * @example
 * const plan = composeStackPlanOf(root, "zitadel", "staging");
 * plan.revision; // "3f9c0a1b2c4d"
 */
export function composeStackPlanOf(
  root: RootRunway,
  stack: string,
  environment: string,
): ComposeStackPlan {
  const render = composeStackRenderOf(composeStackSettingsOf(root), stack, environment);
  // lineWidth 0: never fold, so the same document always gives the same bytes.
  const compose = HEADER + stringify(render.document, { lineWidth: 0 });
  const revision = createHash("sha256").update(compose).digest("hex").slice(0, 12);
  return { ...render, compose, revision };
}
