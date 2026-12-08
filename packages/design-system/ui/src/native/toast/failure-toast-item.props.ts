/**
 * Stackra file contract:
 * Purpose: `FailureToastItemProps`, the props of the native `FailureToastItem` in `failure-toast-item.tsx`.
 * Boundary: types only; internal, not in the `native` barrel.
 * Runtime: react-native
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); STA-3746.
 */
import type { ToastComponentProps } from "heroui-native";

import type { FailureStep } from "#contracts/enums/failure-step.enum";
import type { ToastVariant } from "#contracts/enums/toast-variant.enum";
import type { FailureWords } from "#core/types/failure-words.type";

/** Props of FailureToastItem. */
export interface FailureToastItemProps {
  /** The toast HeroUI Native hands the component. */
  readonly toast: ToastComponentProps;
  /** The catalogue keys of the failure's words. */
  readonly words: FailureWords;
  /** The failure's next step. */
  readonly step: FailureStep;
  /** What the step does; without it the toast has no action. */
  readonly onStep?: ((step: FailureStep) => void) | undefined;
  /** The accessible name of the dismiss button. */
  readonly dismissLabel: string;
  /** The look the provider gives every toast. */
  readonly variant?: ToastVariant | undefined;
}
