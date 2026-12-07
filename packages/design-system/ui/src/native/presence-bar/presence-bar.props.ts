/**
 * Stackra file contract:
 * Purpose: `PresenceBarProps`, the props of the native `PresenceBar` in `presence-bar.tsx`.
 * Boundary: types only; the component and the `./native` entry import it from here.
 * Runtime: react-native
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); ADR 0302 (decision 3); STA-3422.
 */
import type { ViewProps } from "react-native";

import type { PresenceBarContractProps } from "#contracts/types/presence-bar-contract-props.type";

/**
 * Props of the native PresenceBar: the shared contract plus the root `View`'s own props, passed through. `label` names
 * the bar, so the raw accessibility name and role are refused.
 */
export type PresenceBarProps = PresenceBarContractProps &
  Omit<ViewProps, keyof PresenceBarContractProps | "accessibilityLabel" | "accessibilityRole">;
