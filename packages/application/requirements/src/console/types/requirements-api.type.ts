/**
 * Stackra file contract:
 * Purpose: `RequirementsApi`, the console page's client of the Requirements Center: the list query and the six write
 *          actions.
 * Boundary: type only; `requirementsApiOf` builds it over `fetch`, tests pass a stand-in.
 * Runtime: browser
 * Governing contract: STA-3735.
 */
import type { StoreChecklist } from "#core/types/store-checklist.type";

/**
 * One method per endpoint.
 *
 * @example
 * const { checklists } = await api.list();
 */
export type RequirementsApi = {
  /** The caller's checklists, one per store. */
  readonly list: () => Promise<{
    readonly catalogueVersion: string;
    readonly checklists: StoreChecklist[];
  }>;
  /** Starts a requirement. */
  readonly start: (id: string) => Promise<unknown>;
  /** Records an attested answer. */
  readonly attest: (id: string, answer: string) => Promise<unknown>;
  /** Marks a requirement waiting on the store. */
  readonly wait: (id: string, note?: string) => Promise<unknown>;
  /** Marks a requirement done. */
  readonly complete: (id: string) => Promise<unknown>;
  /** Runs a requirement's automatic check. */
  readonly check: (id: string) => Promise<unknown>;
  /** Opens a support conversation; resolves with its id. */
  readonly support: (id: string, message: string) => Promise<string>;
};
