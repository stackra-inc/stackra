/**
 * Stackra file contract:
 * Purpose: `ScrollAreaProps`, the props of the web `ScrollArea`: the shared contract, a class name, and the scroll
 *          box's ref and scroll handler, so a live view (a log that follows its newest line) can read and set its
 *          scroll position (STA-3434).
 * Boundary: types only.
 * Runtime: browser
 * Governing contract: ADR 0302 (decision 3); ADR 0305 (one declaration per file); STA-1371.
 */
import type { Ref, UIEvent } from "react";

import type { ScrollAreaContractProps } from "#contracts/types/scroll-area-contract-props.type";

/** Props of the web ScrollArea. */
export type ScrollAreaProps = ScrollAreaContractProps & {
  /** Styles the root. */
  readonly className?: string | undefined;
  /**
   * The scrolling element itself, the `div` whose `scrollTop` moves: a live log sets `scrollTop = scrollHeight` to
   * follow its newest line. A React 19 ref prop.
   */
  readonly ref?: Ref<HTMLDivElement> | undefined;
  /** Called on every scroll of the region, such as to stop following the newest line once the reader scrolls up. */
  readonly onScroll?: ((event: UIEvent<HTMLDivElement>) => void) | undefined;
};
