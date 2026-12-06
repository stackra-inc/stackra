/**
 * Stackra file contract:
 * Purpose: `RenderWorkerBindingsOptions`, the options of `renderWorkerBindings`: the Worker's live Durable Object state,
 *          which orders the migrations, the runway member key the refusals name, and the environment the queue names
 *          are rendered for (`queueNamePrefixOf`).
 * Boundary: a type only.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (decisions 2 and 4).
 */
import type { LiveDurableObjects } from "#core/types/live-durable-objects.type";

/** Options of one render. */
export interface RenderWorkerBindingsOptions {
  /** The Worker's live Durable Object state (`undefined`: never deployed), which orders the migrations. */
  readonly live?: LiveDurableObjects | undefined;

  /** The runway member key, for the paths of the refusals (default: the facts' member). */
  readonly member?: string | undefined;

  /** The deploy's environment (`staging`), which the `{environment}` of `service.queues.namePrefix` names. */
  readonly environment?: string | undefined;
}
