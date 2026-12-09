/**
 * Stackra file contract:
 * Purpose: `ComposeStackPlan`, the plan `deployCompose` runs (STA-3856 gap G1): a `ComposeStackRender` plus the Compose
 *          file as YAML text and its revision, the first 12 hex digits of the text's SHA-256. The same runway gives the
 *          same revision, so a re-apply finds the revision already on the host and changes nothing.
 * Boundary: type only; the text holds `${NAME:?…}` references, never a value, so the plan may be printed and stored.
 * Runtime: isomorphic
 * Governing contract: ADR 0173; STA-3856.
 */
import type { ComposeStackRender } from "#core/types/compose-stack-render.type";

/** One stack in one environment, ready to deploy. */
export type ComposeStackPlan = ComposeStackRender & {
  /** The Compose file, as the host stores it. */
  readonly compose: string;
  /** The revision: the first 12 hex digits of the SHA-256 of `compose`. */
  readonly revision: string;
};
