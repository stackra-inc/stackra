/**
 * Stackra file contract:
 * Purpose: `SettingsPageProps`, the props of the web `SettingsPage` in `settings-page.tsx`.
 * Boundary: types only; the component and the `./react` entry import it from here.
 * Runtime: browser
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); ADR 0302 (decision 3); STA-3855.
 */
import type { ComponentPropsWithoutRef } from "react";

import type { SettingsPageContractProps } from "#contracts/types/settings-page-contract-props.type";

/**
 * Props of the web SettingsPage: the shared contract plus the root `div`'s own props, passed through. The `div`'s
 * `title` and `children` are the contract's, so the type takes those from the contract.
 */
export type SettingsPageProps = SettingsPageContractProps &
  Omit<ComponentPropsWithoutRef<"div">, keyof SettingsPageContractProps>;
