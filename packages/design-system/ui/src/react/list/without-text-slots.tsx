/**
 * Stackra file contract:
 * Purpose: `WithoutTextSlots`, the wrapper that clears React Aria's text slots around a list option's own content
 *          (its title, description and end content), so a `Text` the app put in a row never names the row on its own
 *          (STA-3614).
 * Boundary: a context provider only; it draws no element. Inside a React Aria `ListBoxItem`, every `Text` takes the
 *           item's label slot (`aria-labelledby`) or description slot (`aria-describedby`): the row's first `Text`, the
 *           name, became the whole accessible name, `aria-labelledby` beat the item's `label`, and several `Text` parts
 *           shared one id. With the context cleared, the row is named by its `label` when it has one, else by its
 *           whole visible text, and axe's `label-content-name-mismatch` holds.
 * Runtime: browser
 * Governing contract: ADR 0302 (decision 3); ADR 0305 (rules 10 and 12: one declaration per file); WCAG 2.2 SC 2.5.3
 *          and 4.1.2; STA-3614.
 */
import type { ReactElement, ReactNode } from "react";
import { TextContext } from "react-aria-components";

/**
 * Renders `children` with React Aria's `TextContext` cleared, so no `Text` inside takes the enclosing item's label or
 * description slot.
 *
 * @param props.children - The option's own content.
 */
export function WithoutTextSlots({ children }: { readonly children: ReactNode }): ReactElement {
  return <TextContext.Provider value={null}>{children}</TextContext.Provider>;
}
