/**
 * Stackra file contract:
 * Purpose: `ContactSupportButtonProps`, the props of the native `ContactSupportButton` in `contact-support-button.tsx`.
 * Boundary: types only; the component and the `./native` entry import it from here.
 * Runtime: react-native
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); ADR 0302 (decision 3); STA-3735.
 */
import type { ViewProps } from "react-native";

import type { ContactSupportButtonContractProps } from "#contracts/types/contact-support-button-contract-props.type";

/** Props of the native ContactSupportButton: the shared contract plus the wrapping View's own props, passed through. */
export type ContactSupportButtonProps = ContactSupportButtonContractProps &
  Omit<ViewProps, keyof ContactSupportButtonContractProps | "children"> & {
    /** Uniwind's class names on the wrapping View. */
    readonly className?: string | undefined;
  };
