/**
 * Stackra file contract:
 * Purpose: unit tests of `dataPlanLines` (STA-3842), the printout `runway data plan` and the data step of
 *          `stackra deploy` share: one line per change with its kind padded to 16 and a `replace-refused` change's
 *          runbook, a `refused:` line per problem, and one line when live matches the declaration.
 * Boundary: test only; pure, on plans built in memory.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0544 (decision 8); STA-3842.
 */
import { describe, expect, it } from "@stackra/testing";

import { DataChangeKind } from "#core/enums/data-change-kind.enum";
import { dataPlanLines } from "#node/functions/data-plan-lines.function";

describe("dataPlanLines", () => {
  it("prints each change, its runbook and each problem", () => {
    expect(
      dataPlanLines({
        lines: [
          {
            kind: DataChangeKind.Create,
            step: "database",
            target: "database pay_staging",
            detail: "owner pay_staging_owner",
          },
          {
            kind: DataChangeKind.ReplaceRefused,
            step: "database",
            target: "database pay_staging",
            detail: "locale C/C -> en_US.UTF-8/en_US.UTF-8 is fixed at creation",
            runbook: "docs: runway data, Replacing a database",
          },
        ],
        refused: true,
        problems: ["database pay_staging: locale is fixed at creation"],
      }),
    ).toEqual([
      "create           database pay_staging: owner pay_staging_owner",
      "replace-refused  database pay_staging: locale C/C -> en_US.UTF-8/en_US.UTF-8 is fixed at creation (runbook: docs: runway data, Replacing a database)",
      "refused: database pay_staging: locale is fixed at creation",
    ]);
  });

  it("prints one line when live matches the declaration", () => {
    expect(dataPlanLines({ lines: [], refused: false, problems: [] })).toEqual([
      "no changes: live matches the declaration",
    ]);
  });
});
