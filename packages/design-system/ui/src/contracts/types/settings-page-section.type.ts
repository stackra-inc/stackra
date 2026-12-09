/**
 * Stackra file contract:
 * Purpose: `SettingsPageSection`, one entry of a `SettingsPage`'s side menu: its key, its words, its icon, where it
 *          leads and whether it may be chosen. The key doubles as the URL fragment in `hash` routing, so a section is
 *          deep-linkable with no extra field.
 * Boundary: types only. The section never holds its own content: the page draws `children` for the current section,
 *           and the app chooses what that is.
 * Runtime: isomorphic
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); ADR 0302 (decision 3); ADR 0303
 *          (decision 5); STA-3855.
 */
import type { CollectionItem } from "#contracts/types/collection-item.type";
import type { IconSlot } from "#contracts/types/icon-slot.type";

/** One section of a settings page. */
export interface SettingsPageSection extends CollectionItem {
  /**
   * The text of the entry, also its accessible name and its line in the narrow-width section picker. The `id` is
   * the URL fragment in `hash` routing, so keep it short and stable (`general`, `custom-domains`).
   */
  readonly label: string;
  /** An icon drawn before the label: an icon name or any icon element. */
  readonly icon?: IconSlot | undefined;
  /**
   * Where the entry leads in `route` routing: an app path for the router (`/projects/p1/settings/general`). Left out
   * in `hash` routing, where the entry leads to `#<id>`. A `route` page whose section has no `href` changes the
   * section through `onSectionChange` only.
   */
  readonly href?: string | undefined;
  /** A count or short flag after the label, for example "2" pending domains; `0` and an empty string draw nothing. */
  readonly badge?: string | number | undefined;
  /** True to show the entry but refuse it, for example a section the person's role may not open. */
  readonly isDisabled?: boolean | undefined;
}
