/**
 * Stackra file contract:
 * Purpose: `SettingsPageGroup`, a titled run of sections in a `SettingsPage`'s side menu ("Project", "Delivery",
 *          "Danger zone"), with an optional `danger` tone that draws the group, its heading and its entries in the
 *          theme's danger colour.
 * Boundary: types only. A group is one level deep: settings pages that need a tree are two pages. The danger tone is
 *           never the only signal: the group's heading names the risk in words (WCAG 1.4.1), so give a danger group a
 *           `label`.
 * Runtime: isomorphic
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); ADR 0302 (decision 3); WCAG 2.2 SC 1.3.1
 *          and 1.4.1; STA-3855.
 */
import type { SettingsPageSection } from "#contracts/types/settings-page-section.type";

/** A group of sections in a settings page's side menu. */
export interface SettingsPageGroup {
  /** The key React keys the group by; unique within the page. */
  readonly id: string;
  /** The group's heading, which also names its list for screen readers. Left out, the group draws no heading. */
  readonly label?: string | undefined;
  /**
   * `danger` for the group of actions that cannot be undone (transfer, archive, delete): its heading, entries and
   * current-entry bar take the danger colour. Leave it out for every other group.
   */
  readonly tone?: "danger" | undefined;
  /** The sections, in order. */
  readonly sections: readonly SettingsPageSection[];
}
