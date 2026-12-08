/**
 * Stackra file contract:
 * Purpose: `derNodeChildren`: the elements inside a constructed DER element (a SEQUENCE, a SET or a context tag), in
 *          order, as parsed `DerNode`s (`@stackra/fiscal`'s `derChildren` slices raw bytes instead, a different shape).
 * Boundary: pure; throws on malformed content, as `readDer` does.
 * Runtime: isomorphic
 * Governing contract: STA-3682 (lifted from tanel-hq/agentic #172); Apple, "Validating apps that connect to your
 *                     server".
 */

import type { DerNode } from "#core/types/der-node.type";

import { readDer } from "#core/functions/read-der.function";

/** Every element of `node`'s content, in order. */
export function derNodeChildren(node: DerNode): DerNode[] {
  const children: DerNode[] = [];
  let offset = 0;
  while (offset < node.content.length) {
    const child = readDer(node.content, offset);
    children.push(child);
    offset += child.raw.length;
  }
  return children;
}
