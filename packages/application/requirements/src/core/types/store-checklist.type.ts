/**
 * Stackra file contract:
 * Purpose: `StoreChecklist`, one store's checklist: whether publishing may go ahead, which required items are
 *          missing, and every item in catalogue order.
 * Boundary: type only; `checklistOf` builds it; the list query returns one per store.
 * Runtime: isomorphic
 * Governing contract: STA-3735.
 */
import type { RequirementStore } from "#contracts/enums/requirement-store.enum";
import type { RequirementItem } from "#core/types/requirement-item.type";

/**
 * Ready means every required item is done.
 *
 * @example
 * if (!checklist.ready) showMissing(checklist.missing);
 */
export type StoreChecklist = {
  /** The store this checklist is for. */
  readonly store: RequirementStore;
  /** Whether every required item is done, so publishing may go ahead. */
  readonly ready: boolean;
  /** Required ids not done yet, in catalogue order. */
  readonly missing: readonly string[];
  /** Every requirement of the store, in catalogue order. */
  readonly items: readonly RequirementItem[];
};
