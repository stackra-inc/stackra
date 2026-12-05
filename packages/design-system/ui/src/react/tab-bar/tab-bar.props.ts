/**
 * Stackra file contract:
 * Purpose: `TabBarProps`, the props of the web `TabBar`: the shared contract, where it sits, its look (a floating
 *          pill or the docked full-width bar) and a class name.
 * Boundary: types only.
 * Runtime: browser
 * Governing contract: ADR 0302 (decision 3); ADR 0305 (one declaration per file); ADR 0317 (as amended on
 *                     2026-12-03); STA-1371; STA-3125.
 */
import type { TabBarVariant } from "#contracts/enums/tab-bar-variant.enum";
import type { TabBarContractProps } from "#contracts/types/tab-bar-contract-props.type";

/** Props of the web TabBar. */
export type TabBarProps = TabBarContractProps & {
  /** `fixed` (the default) pins it to the bottom of the viewport on small screens; `static` keeps it in the flow. */
  readonly position?: "fixed" | "static" | undefined;
  /**
   * `floating` (the default) is a pill clear of the screen edges, the current tab on a lozenge; `docked` is the
   * full-width bar with a top rule. Web only: the native TabBar takes no variant.
   */
  readonly variant?: TabBarVariant | undefined;
  /**
   * Styles the bar. It does not reach the hidden block a fixed bar draws after itself to reserve its space: to hide
   * or move the bar with a class, pass `position="static"` and place it yourself.
   */
  readonly className?: string | undefined;
};
