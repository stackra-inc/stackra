/**
 * Stackra file contract:
 * Purpose: `AssistantLauncherProps`, the props of the native `AssistantLauncher` in `assistant-launcher.tsx`.
 * Boundary: types only; the component and the `./native` entry import it from here.
 * Runtime: react-native
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); ADR 0507.
 */
import type { AssistantLauncherContractProps } from "#contracts/types/assistant-launcher-contract-props.type";

/** Props of the native AssistantLauncher: the shared contract plus a class for its root. */
export type AssistantLauncherProps = AssistantLauncherContractProps & {
  /** Classes added to the root. */
  readonly className?: string | undefined;
};
