/**
 * Stackra file contract:
 * Purpose: `focusInView`, which centres a field or a button in the window and then focuses it, so the list, menu or
 *          popover it opens fits in the window and nothing has to scroll while it is open.
 * Boundary: test support only; it declares no test and is not matched by the Playwright config.
 * Runtime: node
 * Governing contract: ADR 0302 (decision 5); ADR 0022 (test placement).
 *
 * Why it exists: React Aria closes an open non-modal overlay (a combo box list, a menu) when the page scrolls. A field
 * near the window's edge opens its list partly off screen, and Playwright then scrolls to reach an option before it
 * clicks. That scroll closes the list, the option leaves the DOM, and the click waits until the test times out. A
 * field focused in the middle of the window opens a list that is already in view, so no click has to scroll.
 * Every suite that opens such an overlay and then clicks in it uses this one helper, not a local copy.
 */
import type { Locator } from "@playwright/test";

/**
 * Centres `locator` in the window, then focuses it.
 *
 * @example
 * await focusInView(page.getByRole("combobox", { name: "Country" }));
 * await page.keyboard.type("fra");
 */
export async function focusInView(locator: Locator): Promise<void> {
  // `scrollIntoView` from the page, not `scrollIntoViewIfNeeded`: Playwright's own scroll only brings the element to
  // the window's edge, which still leaves no room for the list that opens below it.
  await locator.evaluate((element) => element.scrollIntoView({ block: "center" }));
  await locator.focus();
}
