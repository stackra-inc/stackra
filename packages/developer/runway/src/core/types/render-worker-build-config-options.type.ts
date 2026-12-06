/**
 * Stackra file contract:
 * Purpose: `RenderWorkerBuildConfigOptions`, the options of `renderWorkerBuildConfig`: the Worker's name, its
 *          compatibility date and extra flags, `main` relative to the config's folder, the member's `service` block and
 *          the environment its queue names are rendered for.
 * Boundary: a type only.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (decisions 1 and 11).
 */
import type { WorkerServiceSettings } from "#core/types/worker-service-settings.type";

/** Options of one build config render. */
export interface RenderWorkerBuildConfigOptions {
  /** The Worker's name (`workerNameOf`, or the member key for a local build). */
  readonly name: string;

  /** The compatibility date (the target's, ADR 0519). */
  readonly compatibilityDate: string;

  /** `facts.main` relative to the config's folder. */
  readonly main: string;

  /** Extra compatibility flags from runway.yaml, added after the bundle's own. */
  readonly compatibilityFlags?: readonly string[] | undefined;

  /** The member's `service` block, for the queue name prefix. */
  readonly service: WorkerServiceSettings;

  /** The environment the build is exported for (`staging`): the queue names are rendered for it. */
  readonly environment: string;

  /** The runway member key, for the refusals' paths (default: the facts' member). */
  readonly member?: string | undefined;
}
