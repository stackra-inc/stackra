/**
 * Stackra file contract:
 * Purpose: `UpgradeCodemod`, one entry of `UPGRADE_CODEMODS`: the release that carried a breaking change, its upgrade
 *          note (what changed and the manual step a person takes), and the commands `stackra upgrade` runs after the
 *          install (`steps`).
 * Boundary: type only. A codemod without steps is a note only. Source rewrites (ADR 0199 decision 2: ast-grep and
 *           ts-morph) are not part of the type yet: the engines are a follow-up, so a note names the change by hand.
 * Runtime: node
 * Governing contract: ADR 0199 (decision 2); STA-145.
 */
import type { UpgradeStep } from "#node/upgrade/types/upgrade-step.type";

/** One breaking change and how a consumer moves past it. */
export type UpgradeCodemod = {
  /** A stable kebab-case id, `--only` takes it. */
  readonly id: string;

  /** The release that carried the change: the codemod runs when an upgrade crosses it. */
  readonly version: string;

  /** One line: what changed. */
  readonly title: string;

  /** The upgrade note: what changed, why, and what is left to a person. */
  readonly note: string;

  /** The changeset and issue that made the change, such as `149ca06, STA-1895`. */
  readonly source: string;

  /** Commands to run after the install. */
  readonly steps?: readonly UpgradeStep[];
};
