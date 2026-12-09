/**
 * Stackra file contract:
 * Purpose: `AssistantButtonProps`, the props of the native `AssistantButton` in `assistant-button.tsx`.
 * Boundary: types only; the component and the `./native` entry import it from here.
 * Runtime: react-native
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); ADR 0507.
 */
import type { PressableProps } from "react-native";

import type { AssistantButtonContractProps } from "#contracts/types/assistant-button-contract-props.type";

/** Props of the native AssistantButton: the shared contract plus the Pressable's props (a Menu trigger's `asChild`). */
export type AssistantButtonProps = AssistantButtonContractProps &
  Omit<PressableProps, keyof AssistantButtonContractProps | "children" | "disabled" | "style"> & {
    /** Classes added to the root. */
    readonly className?: string | undefined;
  };
