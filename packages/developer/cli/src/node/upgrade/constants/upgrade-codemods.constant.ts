/**
 * Stackra file contract:
 * Purpose: `UPGRADE_CODEMODS`, every codemod `stackra upgrade` knows, oldest release first: an upgrade runs the steps of
 *          each entry whose release is after the workspace's version and at or before the target, in this order,
 *          between `pnpm install` and `stackra gen`.
 * Boundary: data only. An entry is a command the upgrade can run for the app; the prose of a release (what changes,
 *           the manual edits, the checks, the rollback) is its upgrade note page under
 *           `apps/docs/src/docs/customers/upgrading`, which the upgrade prints. Empty today: the 0.4.0 to 0.34.0 entries
 *           of the first draft (#1464) were notes the release pages now carry, and their three steps
 *           (`stackra encore:prepare` in every service, for 0.30.0, 0.33.0 and 0.33.1) are done by `stackra gen` since
 *           0.35.0 (the 0.35 note, change 14), which every upgrade runs last. A later release that needs a command run
 *           in the app adds its entry here.
 * Runtime: node
 * Governing contract: ADR 0199 (decision 2); ADR 0013 (decision 5); STA-145.
 */
import type { UpgradeCodemod } from "#node/upgrade/types/upgrade-codemod.type";

/** The codemods, oldest release first. */
export const UPGRADE_CODEMODS: readonly UpgradeCodemod[] = [];
