/**
 * Stackra file contract:
 * Purpose: `UpgradeCodemod`, one entry of `UPGRADE_CODEMODS`: the release that carried a mechanical change, one line
 *          on what it does, and the commands `stackra upgrade` runs after the install (`steps`).
 * Boundary: type only. The prose of a release (what changes, the manual edits, the checks) is its upgrade note page,
 *           which `stackra upgrade` prints; an entry exists only for a command the upgrade can run for the app. Source
 *           rewrites (ADR 0199 decision 2: ast-grep and ts-morph) are not part of the type yet.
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

  /** What the codemod does, in a sentence or two; the release's upgrade note page has the rest. */
  readonly note: string;

  /** The changeset and issue that made the change, such as `149ca06, STA-1895`. */
  readonly source: string;

  /** Commands to run after the install. */
  readonly steps?: readonly UpgradeStep[];
};
