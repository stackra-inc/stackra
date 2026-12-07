/**
 * Stackra file contract:
 * Purpose: `canDrawTogether(a, b)`, whether two elements of a board can be on screen at once. Not when one is in another
 *          overlay than the other (each overlay has its own main action), in different `return` expressions of one
 *          function (a function returns once), or in different arms of one `? :`. Anything else is taken to draw
 *          together, so a doubtful case is still counted.
 * Boundary: pure.
 * Runtime: node
 * Governing contract: STA-3660.
 */
import type { BoardPlace } from "#node/design/types/board-place.type";

/**
 * Whether two places can draw together.
 *
 * @param a - one element's place.
 * @param b - the other's.
 * @example
 * canDrawTogether(onPage, inDrawer); // false
 */
export function canDrawTogether(a: BoardPlace, b: BoardPlace): boolean {
  if (a.overlay !== b.overlay) return false;
  if (
    a.returns.some((left) =>
      b.returns.some((right) => left.fn === right.fn && left.start !== right.start),
    )
  )
    return false;
  return !a.arms.some((left) =>
    b.arms.some((right) => left.id === right.id && left.arm !== right.arm),
  );
}
