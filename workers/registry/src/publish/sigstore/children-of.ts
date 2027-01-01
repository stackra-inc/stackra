/**
 * Stackra file contract:
 * Purpose: `childrenOf`: the elements inside a constructed DER element, in order (STA-3976 F2).
 * Boundary: pure; each child must end inside its parent (`readDer` with the parent's end as the limit).
 * Runtime: worker
 * Governing contract: ADR 0453 (decision 9, amendment 2026-12-09); ITU-T X.690.
 */
import type { DerNode } from "#src/interfaces/der-node.interface";
import { readDer } from "#src/publish/sigstore/read-der";

/**
 * The elements inside a constructed element, in order.
 *
 * @example
 * const [tbs, algorithm, signature] = childrenOf(der, readDer(der, 0));
 */
export function childrenOf(bytes: Uint8Array, node: DerNode): DerNode[] {
  const children: DerNode[] = [];
  for (let at = node.valueStart; at < node.end;) {
    const child = readDer(bytes, at, node.end);
    children.push(child);
    at = child.end;
  }
  return children;
}
