/**
 * Stackra file contract:
 * Purpose: `LocalisedText`: one text of a namespace's display configuration in each browser locale.
 * Boundary: type only.
 * Runtime: worker
 * Governing contract: ADR 0453; ADR 0297 (locales); STA-3774.
 */
import type { BrowseLocale } from "#src/interfaces/browse-locale.type";

/** One text in each browser locale; a plain string in the configuration fills every locale with the same text. */
export type LocalisedText = Readonly<Record<BrowseLocale, string>>;
