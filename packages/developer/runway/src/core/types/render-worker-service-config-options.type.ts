/**
 * Stackra file contract:
 * Purpose: `RenderWorkerServiceConfigOptions`, the options of `renderWorkerServiceConfig`: the Worker's name in the
 *          environment, the member key the refusals name, `main` relative to the written config, and the live Durable
 *          Object state that orders the migrations.
 * Boundary: a type only.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (decision 2).
 */
import type { LiveDurableObjects } from "#core/types/live-durable-objects.type";

/** Options of one service config render. */
export interface RenderWorkerServiceConfigOptions {
  /** The Worker's name in this environment (`workerNameOf`). */
  readonly name: string;

  /** The runway member key, for the refusals' paths. */
  readonly member: string;

  /** The deploy's environment (`staging`): the queue names are rendered for it (`queueNamePrefixOf`). */
  readonly environment: string;

  /** `facts.main` as the written config must name it (relative to the config's folder); `facts.main` when unset. */
  readonly main?: string | undefined;

  /** The Worker's live Durable Object state; `undefined` for a Worker never deployed. */
  readonly live?: LiveDurableObjects | undefined;
}
