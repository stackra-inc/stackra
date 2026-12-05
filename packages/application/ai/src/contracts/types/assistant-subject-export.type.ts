/**
 * Stackra file contract:
 * Purpose: `AssistantSubjectExport`, what the assistant holds about a person for their access request: each of their
 *          threads with its turns (who spoke and the text), oldest first.
 * Boundary: a type only. The person's own words and the answers they were shown; runs hold hashes and codes only
 *           (ADR 0100 decision 9), so they add counts, not text.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 28: `DataRightsHook`); ADR 0189 (decision 1: the subject's export).
 */
import type { HistoryTurn } from "#contracts/wire/history-turn.type";

/** A person's assistant data. */
export interface AssistantSubjectExport {
  /** The person the export is for. */
  readonly principalId: string;

  /** Each thread, oldest first. */
  readonly threads: readonly {
    /** The thread's id. */
    readonly threadId: string;
    /** When it was opened. */
    readonly createdAt: string;
    /** Its turns, oldest first. */
    readonly turns: readonly HistoryTurn[];
  }[];
}
