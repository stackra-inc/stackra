/**
 * Stackra file contract:
 * Purpose: `PresenceBarProps`, the props of the web `PresenceBar` in `presence-bar.tsx`.
 * Boundary: types only; the component and the `./react` entry import it from here.
 * Runtime: browser
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); ADR 0302 (decision 3); STA-3422.
 */
import type { ComponentProps } from "react";

import type { PresenceBarContractProps } from "#contracts/types/presence-bar-contract-props.type";

/**
 * Props of the web PresenceBar: the shared contract plus the root `div`'s own props, passed through. `label` names the
 * bar, so `role` and `aria-label` are refused.
 */
export type PresenceBarProps = PresenceBarContractProps &
  Omit<ComponentProps<"div">, keyof PresenceBarContractProps | "role" | "aria-label">;
