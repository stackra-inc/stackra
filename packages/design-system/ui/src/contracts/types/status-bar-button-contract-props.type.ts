/**
 * Stackra file contract:
 * Purpose: the props of `StatusBar.Button`, an item that opens what it reports: an item's props, with the words left
 *          out only when `label` names an icon-only button, so the type refuses a button with no name.
 * Boundary: types only. What a press does is the runtime's (`onPress`, or `href` on the web).
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (decision 3); ADR 0303 (decision 7: `label` is a string where it names something);
 *          STA-3811 (G4); WCAG 2.2 SC 2.5.3 and 4.1.2.
 */
import type { ReactNode } from "react";

import type { StatusBarItemContractProps } from "#contracts/types/status-bar-item-contract-props.type";

/** Props of `StatusBar.Button`: words, or an icon with a `label`. */
export type StatusBarButtonContractProps = Omit<StatusBarItemContractProps, "children"> &
  (
    | {
        /** The button's words; they are its name. */
        readonly children: ReactNode;
        /** A fuller spoken name that starts with the words ("3 problems" for "3"). */
        readonly label?: string | undefined;
      }
    | {
        /** No words: the button is its icon. */
        readonly children?: undefined;
        /** The spoken name of the icon-only button ("Help"); required when there are no words. */
        readonly label: string;
      }
  );
