/**
 * Stackra file contract:
 * Purpose: `printDeployResults(io, results, data?)`, the one line per target `stackra deploy` prints after it runs:
 *          target, short commit, status and the provider's reference when it has one. The environment's Figentra Data
 *          targets come first, in the same shape (STA-3842): `<environment>/data/<cluster> <commit> <status>
 *          (figentra-data: <detail>)`, where the status is `unchanged`, `applied`, `waiting` (for `--confirm`) or
 *          `refused`.
 * Boundary: prints only.
 * Runtime: node
 * Governing contract: ADR 0352 (decision 3); ADR 0544 (decision 8); STA-607; STA-3842.
 */
import type { DeployResult } from "@stackra/runway";
import type { DeployDataOutcome } from "@stackra/runway/node";

import type { CliIo } from "#node/types/cli-io.type";

/**
 * Prints each data target, then each shipped target.
 *
 * @param data - the commit the deploy ran for and the data step's outcomes (`deployData`), printed first.
 * @example
 * printDeployResults(io, await deploy(root, environment, sha, providers));
 * printDeployResults(io, results, { sha, outcomes: report.outcomes });
 */
export function printDeployResults(
  io: CliIo,
  results: readonly DeployResult[],
  data: { readonly sha: string; readonly outcomes: readonly DeployDataOutcome[] } = {
    sha: "",
    outcomes: [],
  },
): void {
  for (const outcome of data.outcomes)
    io.out(
      `${outcome.target} ${data.sha.slice(0, 12)} ${outcome.status} (figentra-data: ${outcome.detail})\n`,
    );
  for (const { record, report } of results)
    io.out(
      `${record.target} ${record.sha.slice(0, 12)} ${report.status}${record.reference === "" ? "" : ` (${record.reference})`}\n`,
    );
}
