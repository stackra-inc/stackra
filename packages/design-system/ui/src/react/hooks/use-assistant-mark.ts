/**
 * Stackra file contract:
 * Purpose: `useAssistantMark(props)`, what a `AssistantMark` draws, shared by its web and native twins: the square's side for
 *          its size, its state, and the product's own mark (the mark's own `mark`, else the nearest
 *          `AssistantIdentityProvider`'s) drawn for that side and state; none means the neutral tile.
 * Boundary: reads `AssistantIdentityContext` and calls a function mark; the twins draw the square, its name and the
 *           neutral tile.
 * Runtime: isomorphic
 * Governing contract: ADR 0004 §1 (the shared React layer); ADR 0507 (decision 4); STA-3811 (a product's own mark).
 */
import { use } from "react";

import type { AssistantMarkContractProps } from "#contracts/types/assistant-mark-contract-props.type";
import { AssistantIdentityContext } from "#react/hooks/assistant-identity-context";
import type { AssistantMarkDrawing } from "#react/hooks/assistant-mark-drawing.type";

/** The square's side in pixels (points on native) by size. */
const SIDE = { sm: 16, md: 20, lg: 28 } as const;

/**
 * What a AssistantMark draws.
 *
 * @example
 * const { side, status, productMark } = useAssistantMark({ mark, size, status: given });
 */
export function useAssistantMark({
  mark,
  size = "md",
  status = "idle",
}: Pick<AssistantMarkContractProps, "mark" | "size" | "status">): AssistantMarkDrawing {
  const provided = use(AssistantIdentityContext)?.mark;
  const slot = mark ?? provided;
  const side = SIDE[size];
  return { side, status, productMark: typeof slot === "function" ? slot({ side, status }) : slot };
}
