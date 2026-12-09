/**
 * Stackra file contract:
 * Purpose: `TEST_CODEMOD`, a codemod of 0.37.0 that runs a command in every service; the command tests swap it in
 *          for the (empty) `UPGRADE_CODEMODS`.
 * Boundary: test fixture only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); STA-145.
 */
import type { UpgradeCodemod } from "#node/upgrade/types/upgrade-codemod.type";

/** A codemod of 0.37.0 that runs a command in every service. */
export const TEST_CODEMOD: UpgradeCodemod = {
  id: "services-prepare",
  version: "0.37.0",
  title: "Each service is prepared again",
  note: "Runs stackra prepare in every service.",
  source: "abc1234, STA-145",
  steps: [{ command: ["stackra", "prepare"], in: "services" }],
};
