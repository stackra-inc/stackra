/**
 * Stackra file contract:
 * Purpose: the props every runtime's `AssistantMark` takes: the neutral tile mark, or a product's own mark in its place, its
 *          state and size, and an optional name.
 * Boundary: types only. Without a `label` the mark is decorative (the words beside it carry the meaning).
 * Runtime: isomorphic
 * Governing contract: ADR 0507 (Ask AI: AI slots in the design system); STA-3811 (a product's own mark).
 */
import type { Size } from "#contracts/enums/size.enum";
import type { AssistantStatus } from "#contracts/enums/assistant-status.enum";
import type { AssistantMarkSlot } from "#contracts/types/assistant-mark-slot.type";

/** Props shared by the web and native `AssistantMark`. */
export interface AssistantMarkContractProps {
  /** The mark's spoken name; left out, the mark is hidden from assistive technology. */
  readonly label?: string | undefined;
  /**
   * This mark's own drawing, in place of the nearest `AssistantIdentityProvider`'s: an element that fills the square, or a
   * function of its side and state. Left out, the provider's mark is drawn, else the neutral tile.
   */
  readonly mark?: AssistantMarkSlot | undefined;
  /** `working` pulses the spark (still under reduced motion), `error` flattens it to a bar. Defaults to `idle`. */
  readonly status?: AssistantStatus | undefined;
  /** `sm` 16, `md` 20 (the default), `lg` 28. */
  readonly size?: Size | undefined;
}
