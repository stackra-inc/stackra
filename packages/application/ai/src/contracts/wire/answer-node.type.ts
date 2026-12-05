/**
 * Stackra file contract:
 * Purpose: `AnswerNode`, one node of an answer document on the wire: an optional `id`, the registered block's key
 *          (`answer.kpi`), its JSON `props` and `input`, and its `children`.
 * Boundary: a type only. It is the L2 `DocumentNode` shape of `@stackra/experience` (ADR 0110), written here so the
 *           contracts entry needs no dependency on `@stackra/experience` (which would close a package cycle through
 *           `@stackra/rules`). Data that names a registered block, never markup or code (ADR 0110 decision 4).
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 22); ADR 0110 (decisions 1 and 4).
 */
import type { Json } from "@stackra/contracts";

/** One node of an answer document. */
export interface AnswerNode {
  /** The node's id, unique in its document; the server sets it when the block answers events. */
  readonly id?: string;

  /** The registered block's key: `answer.<name>` for the catalogue, `<member>.<name>` for a product block. */
  readonly block: string;

  /** The block's props, already resolved from tool results by the server; never a value the model typed. */
  readonly props?: Readonly<Record<string, Json>>;

  /** The block's input (the query it reads), when the block accepts one. */
  readonly input?: Json;

  /** The nodes inside it. */
  readonly children?: readonly AnswerNode[];
}
