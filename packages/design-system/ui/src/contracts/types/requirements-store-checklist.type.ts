/**
 * Stackra file contract:
 * Purpose: `RequirementsStoreChecklist`, one store's requirements: the store, whether publishing is allowed (every
 *          required item done), the ids of the required items still missing, and the items.
 * Boundary: types only; one entry of `GET /app/requirements`'s `checklists` in `@stackra/requirements`.
 * Runtime: isomorphic
 * Governing contract: ADR 0305 (rules 10 and 12); ADR 0545; STA-3735.
 */
import type { RequirementStore } from "#contracts/enums/requirement-store.enum";
import type { RequirementItem } from "#contracts/types/requirement-item.type";

/** One store's checklist. */
export interface RequirementsStoreChecklist {
  /** The store this checklist is for (`app_store` or `google_play`). */
  readonly store: RequirementStore;
  /** True when every required item is done, so the app may be published to the store. */
  readonly ready: boolean;
  /** The ids of the required items not done yet. */
  readonly missing: readonly string[];
  /** The store's requirements, in the order the server lists them. */
  readonly items: readonly RequirementItem[];
}
