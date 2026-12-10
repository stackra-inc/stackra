/**
 * Stackra file contract:
 * Purpose: `unavailableStage(name, title, gap, feature)`, the typed placeholder of a `runway up` stage (STA-3856) whose
 *          lane has not landed in this version of Runway (the go-live gaps G1 to G6): it plans nothing
 *          and answers `unavailable`, naming the gap and the command that will do the work, so the run stops there (or,
 *          with `--skip-unavailable`, records it and goes on) and resumes from it once a release carries it.
 * Boundary: pure; calls nothing.
 * Runtime: isomorphic
 * Governing contract: STA-3856.
 */
import type { RunwayUpStageName } from "#core/types/runway-up-stage-name.type";
import type { RunwayUpStage } from "#core/types/runway-up-stage.type";

/**
 * A placeholder stage.
 *
 * @param feature - the command or feature that will do the stage's work (`runway vault ensure`).
 * @example
 * unavailableStage("vault", "vault project and folders", "G4", "runway vault ensure").available; // false
 */
export function unavailableStage(
  name: RunwayUpStageName,
  title: string,
  gap: string,
  feature: string,
): RunwayUpStage {
  const detail = `not available in this version: ${feature} (${gap}) has not landed`;
  return {
    name,
    title,
    gap,
    available: false,
    plan: async () => [],
    apply: async () => ({ status: "unavailable", detail }),
    verify: async () => ({ status: "unavailable", detail }),
  };
}
