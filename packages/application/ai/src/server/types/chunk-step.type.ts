/**
 * Stackra file contract:
 * Purpose: `ChunkStep`, one step of the envelope encoder's pipeline: it turns each UI message chunk of a run into zero
 *          or more chunks (a check drops, cuts or replaces; a resolver fills values), and may add chunks when the run's
 *          stream ends.
 * Boundary: a type only. Steps are built per run (they may hold the run's state: the asks counted, the tool outputs
 *           seen) and run in order; the last one is always the wire check, so nothing the client would refuse leaves.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 10, 22 and 28).
 */
import type { UIMessageChunk } from "ai";

/** One step of the encoder's pipeline. */
export interface ChunkStep {
  /** The chunks to pass on for `chunk`, in order (`[]` drops it). */
  readonly transform: (
    chunk: UIMessageChunk,
  ) => readonly UIMessageChunk[] | Promise<readonly UIMessageChunk[]>;

  /** Chunks to add once the run's stream has ended. */
  readonly flush?: () => readonly UIMessageChunk[] | Promise<readonly UIMessageChunk[]>;
}
