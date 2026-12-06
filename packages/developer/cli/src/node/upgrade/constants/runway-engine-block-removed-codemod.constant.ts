/**
 * Stackra file contract:
 * Purpose: `RUNWAY_ENGINE_BLOCK_REMOVED_CODEMOD`, 0.34.0: the engine block in the root runway file is removed and refused.
 * Boundary: data only; a note with the manual step (`stackra gen` runs last in every upgrade).
 * Runtime: node
 * Governing contract: ADR 0199 (decision 2); ADR 0013 (decision 5); STA-145; changeset runway-engine-block-removed (b21afe3) and runway-root-defaults-and-show (b51486a).
 */
import type { UpgradeCodemod } from "#node/upgrade/types/upgrade-codemod.type";

/** The runway engine block is removed. */
export const RUNWAY_ENGINE_BLOCK_REMOVED_CODEMOD: UpgradeCodemod = {
  id: "runway-engine-block-removed",
  version: "0.34.0",
  title: "The engine block (providers.encore) in the root runway file is removed",
  note: "Delete providers.encore from the root runway.yaml, empty or filled: gen, stackra validate --repository, runway validate and the stackra dev pre-flight refuse a file that still holds it (runway_engine_block_removed). A service's encore.app is always written with an empty id, so the service runtime runs locally with no hosted link. A release to the engine cloud reads its app id only from the job's environment (STACKRA_RUNWAY_ENCORE_APP); a target naming that destination without it is refused.",
  source: "b21afe3, b51486a, plan V13",
};
