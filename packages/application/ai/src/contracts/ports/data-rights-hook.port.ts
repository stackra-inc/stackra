/**
 * Stackra file contract:
 * Purpose: the `DataRightsHook` port: how the host's data-rights flow (the access request and the erasure saga)
 *          reaches the assistant's data: `export` a person's threads and turns, `erase` them with their runs and
 *          envelope logs.
 * Boundary: an abstract class that is its own token, keyed `ai.DataRightsHook`. One of the four ports ADR 0538
 *           decision 28 adds; `@stackra/ai/server`'s `AssistantDataRightsDriver` implements it over `ConversationStore`,
 *           `RunStore` and `ThreadStore`, and the host's privacy flow calls it. A legal hold keeps what it covers
 *           (the stores' own `forget` rule).
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 28); ADR 0189 (decisions 1 and 2).
 */
import { Port } from "@stackra/contracts";

import type { AssistantErasure } from "#contracts/types/assistant-erasure.type";
import type { AssistantSubjectExport } from "#contracts/types/assistant-subject-export.type";

/**
 * The assistant's half of a person's data rights.
 *
 * @example
 * const data = await rights.export("usr_1");
 * const { threads, runs } = await rights.erase("usr_1");
 */
export abstract class DataRightsHook extends Port {
  /** Type-only port key, so `DriverName<DataRightsHook>` narrows to this port's drivers. */
  declare readonly "~key": "ai.DataRightsHook";

  /** Everything the assistant holds for `principalId`, for their access request. */
  abstract export(principalId: string): Promise<AssistantSubjectExport>;

  /** Erases it, with the runs that acted for them and every envelope log. Idempotent. */
  abstract erase(principalId: string): Promise<AssistantErasure>;
}
