/**
 * Stackra file contract:
 * Purpose: `ThreadEntry`, a sequenced envelope message before the `ThreadStore` numbers it: a `chunk` with its run, or
 *          a run `state`, with no `seq` yet.
 * Boundary: a type only, derived from `AssistantEnvelope`; the store adds the `seq` as it appends.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 11 and 12).
 */
import type { AssistantEnvelope } from "#contracts/wire/assistant-envelope.type";

/** A sequenced message without its `seq`. */
export type ThreadEntry = AssistantEnvelope extends infer Each
  ? Each extends AssistantEnvelope
    ? Omit<Each, "seq">
    : never
  : never;
