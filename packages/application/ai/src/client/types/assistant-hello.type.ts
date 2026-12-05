/**
 * Stackra file contract:
 * Purpose: `AssistantHello`, what `AssistantTransport.connect` takes: the thread to open (`null` for a new one) and
 *          the page context to send with it.
 * Boundary: a type only. `after` is not a field: the transport sends its own last applied `seq`, so a caller cannot
 *           ask for a replay that would show a duplicate.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 11, 12 and 17).
 */
import type { PageContextV1 } from "#contracts/page-context/page-context-v1.type";

/** A thread to connect to. */
export interface AssistantHello {
  /** The thread's id; `null` opens a new thread. */
  readonly threadId: string | null;

  /** The page the person is on, ids only. */
  readonly pageContext?: PageContextV1 | undefined;
}
