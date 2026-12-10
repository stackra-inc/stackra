/**
 * Stackra file contract:
 * Purpose: `secretsSyncUpStage(deps)`, the `secrets-sync` stage of `runway up` (STA-3856): every member's declared
 *          secret names, from the job's decrypted vault scope, into the runtimes (the Workers' Secrets Store and Worker
 *          secrets), through the body of `runway secrets sync` (`syncSecrets`, ADR 0525):
 *          - plan: the sync's dry run, which lists the names and their writers and reads no value;
 *          - apply: the sync; it fails on the first missing name, before writing it, and refuses outside a proved
 *            runner (G6 widens the proof to the build box);
 *          - verify: nothing more to read; the sync checks each write.
 * Boundary: names only; values stay in memory inside `syncSecrets`.
 * Runtime: node
 * Governing contract: STA-3856; ADR 0525; STA-2100.
 */
import type { RunwayUpStage } from "#core/types/runway-up-stage.type";
import { readRunways } from "#node/functions/read-runways.function";
import { syncSecrets } from "#node/functions/sync-secrets.function";
import type { RunwayUpStageDeps } from "#node/types/runway-up-stage-deps.type";

/**
 * The secret sync stage.
 *
 * @example
 * await secretsSyncUpStage({}).plan(context); // the sync's dry-run lines: names and writers
 */
export function secretsSyncUpStage(deps: Pick<RunwayUpStageDeps, "sync" | "ci">): RunwayUpStage {
  const sync = deps.sync ?? syncSecrets;
  return {
    name: "secrets-sync",
    title: "secrets into the Workers' stores",
    available: true,
    async plan({ repository, environment }) {
      const lines: string[] = [];
      await sync({
        environment,
        runways: readRunways(repository),
        repository,
        dryRun: true,
        log: (line) => lines.push(line),
        ci: deps.ci,
      });
      return lines;
    },
    async apply({ repository, environment, log }) {
      await sync({
        environment,
        runways: readRunways(repository),
        repository,
        dryRun: false,
        log: (line) => log(`  ${line}`),
        ci: deps.ci,
      });
      return { status: "done", detail: "every declared name synced" };
    },
    verify: async () => ({ status: "done", detail: "" }),
  };
}
