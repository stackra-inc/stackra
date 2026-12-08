/**
 * Stackra file contract:
 * Purpose: `ContactSupportButtonProps`, the props of the web `ContactSupportButton` in `contact-support-button.tsx`.
 * Boundary: types only; the component and the `./react` entry import it from here.
 * Runtime: browser
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); ADR 0302 (decision 3); STA-3735.
 */
import type { ComponentPropsWithoutRef } from "react";

import type { ContactSupportButtonContractProps } from "#contracts/types/contact-support-button-contract-props.type";

/** Props of the web ContactSupportButton: the shared contract plus the wrapping `div`'s own props, passed through. */
export type ContactSupportButtonProps = ContactSupportButtonContractProps &
  Omit<ComponentPropsWithoutRef<"div">, keyof ContactSupportButtonContractProps | "children">;
