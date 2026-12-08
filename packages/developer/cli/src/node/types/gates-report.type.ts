/**
 * Stackra file contract:
 * Purpose: `GatesReport`, what `stackra gates` writes to `.stackra/gates.json`: the gate status (`green`, `red` or
 *          `gap`), when it ran, the CLI version, the tree it ran on (`head` and `fingerprint`), each phase's row and
 *          every finding. A runner reads it to decide whether a run may report done, and publish reads it to refuse a
 *          build whose gates are red, missing or older than the last change.
 * Boundary: type only; JSON on disk, so every field is plain data. `schema` changes only when a field changes meaning.
 * Runtime: node
 * Governing contract: ADR 0282 (decision 3); ADR 0506 (`--json` data); STA-3633 (the gate report).
 */
import type { Finding } from "@stackra/repo-checks/node";

import type { GatesPhaseRow } from "#node/types/gates-phase-row.type";
import type { GatesStatus } from "#node/types/gates-status.type";

/** The report on disk. */
export type GatesReport = {
  /** The report format; 1 for this shape. */
  readonly schema: 1;
  /** The gate verdict: `green` when every gate passed, `red` when one failed, `gap` when one could not run. */
  readonly status: GatesStatus;
  /** When the gate ran, ISO 8601 in UTC. */
  readonly at: string;
  /** The `@stackra/cli` version that ran it. */
  readonly cli: string;
  /** The commit it ran on, or `null` outside a git checkout. */
  readonly head: string | null;
  /**
   * The tree it ran on: a SHA-256 of the commit, the uncommitted changes and the untracked files' contents, or `null`
   * outside a git checkout. `stackra gates --verify` compares it with the tree now, so a report older than the last
   * change is refused.
   */
  readonly fingerprint: string | null;
  /** Each phase in run order. */
  readonly phases: readonly GatesPhaseRow[];
  /** Every finding of every phase. */
  readonly findings: readonly Finding[];
};
