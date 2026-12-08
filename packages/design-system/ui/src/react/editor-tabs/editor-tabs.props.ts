/**
 * Stackra file contract:
 * Purpose: `EditorTabsProps`, the props of the web `EditorTabs` in `editor-tabs.tsx`.
 * Boundary: types only; the component and the `./react` entry import it from here.
 * Runtime: browser
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); ADR 0302 (decision 3); STA-3811.
 */
import type { ComponentProps } from "react";

import type { EditorTabsContractProps } from "#contracts/types/editor-tabs-contract-props.type";

/**
 * Props of the web EditorTabs: the shared contract plus the root `div`'s own props, which pass through. The tabs are
 * `items` and `children` is the selected tab's content.
 */
export type EditorTabsProps = EditorTabsContractProps &
  Omit<ComponentProps<"div">, keyof EditorTabsContractProps | "children">;
