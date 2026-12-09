/**
 * Stackra file contract:
 * Purpose: `SettingsPageProps`, the props of the native `SettingsPage` in `settings-page.tsx`.
 * Boundary: types only; the component and the `./native` entry import it from here.
 * Runtime: react-native
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); ADR 0302 (decision 3); STA-3855.
 */
import type { ViewProps } from "react-native";

import type { SettingsPageContractProps } from "#contracts/types/settings-page-contract-props.type";

/** Props of the native SettingsPage: the shared contract plus the root `View`'s own props, passed through. */
export type SettingsPageProps = SettingsPageContractProps &
  Omit<ViewProps, keyof SettingsPageContractProps>;
