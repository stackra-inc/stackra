/**
 * Stackra file contract:
 * Purpose: `dataUpStage(step)`, the `data` stage of `runway up` (STA-3856): the environment's Figentra Data databases,
 *          roles, extensions and Hyperdrive configurations, through the deploy's data step (`deployData`, ADR 0544
 *          decision 8, the same body `runway data apply` and `stackra deploy` use):
 *          - plan: each data target of the environment (`dataTargetsOf`) with the resources it places, from the root
 *            runway only;
 *          - apply: plans each target against its live cluster and applies the changes, idempotently. `runway up` is
 *            the owner's command for a non-production environment (owner ruling 2026-12-09), and a production run has
 *            already checked `--confirm <product>-production`, so the step runs confirmed;
 *          - verify: plans again, as a dry run, and passes only when every target is unchanged.
 * Boundary: the step's drivers read each cluster's credentials by name from the job's environment; lines name
 *           objects, settings and vault paths, never a value.
 * Runtime: node
 * Governing contract: STA-3856; ADR 0544 (decision 8); STA-3842.
 */
import { dataTargetsOf } from "#core/functions/data-targets-of.function";
import type { RunwayUpStage } from "#core/types/runway-up-stage.type";
import { deployData } from "#node/functions/deploy-data.function";

/**
 * The data stage.
 *
 * @param step - the data step; a test passes one over memory drivers.
 * @example
 * await dataUpStage().plan(context); // ["staging/data/eu-main: os-identity, os-tenancy"]
 */
export function dataUpStage(step: typeof deployData = deployData): RunwayUpStage {
  return {
    name: "data",
    title: "databases, roles and Hyperdrive",
    available: true,
    plan: async ({ runway, environment }) =>
      dataTargetsOf(runway, environment).map(
        ({ id, resources }) => `${id}: ${resources.join(", ")}`,
      ),
    async apply({ repository, runway, environment, log }) {
      const report = await step({
        repository,
        runway,
        environment,
        confirmed: true,
        dryRun: false,
        log: (line) => log(`  ${line}`),
      });
      if (report.stop !== undefined) return { status: "failed", detail: report.stop };
      if (report.outcomes.length === 0)
        return { status: "skipped", detail: "no figentra-data resource in this environment" };
      const applied = report.outcomes.filter(({ status }) => status === "applied").length;
      return {
        status: "done",
        detail: `${report.outcomes.length} target(s), ${applied} applied, ${report.outcomes.length - applied} unchanged`,
        names: report.outcomes.map(({ target }) => target),
      };
    },
    async verify({ repository, runway, environment }) {
      const report = await step({
        repository,
        runway,
        environment,
        confirmed: false,
        dryRun: true,
        log: () => undefined,
      });
      const differ = report.outcomes.filter(({ status }) => status !== "unchanged");
      return differ.length === 0
        ? { status: "done", detail: "every data target matches its declaration" }
        : {
            status: "failed",
            detail: `still differs after apply: ${differ.map(({ target, detail }) => `${target} (${detail})`).join("; ")}`,
          };
    },
  };
}
