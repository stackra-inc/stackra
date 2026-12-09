/**
 * Stackra file contract:
 * Purpose: `AssistantText`, a product's own words for the assistant parts: given one of this package's keys and its ICU
 *          values, the product's message for it, or `undefined` to keep the package's neutral word.
 * Boundary: types only. The product formats its own message (its own catalogue, its own locales), so a product sets its
 *           assistant's name and voice without touching the `ui` namespace, which gen keeps to this package.
 * Runtime: isomorphic
 * Governing contract: ADR 0080; ADR 0268 (R15: ICU, typed keys); ADR 0507 (decision 4, as amended by STA-3880: a
 *                     product passes its own name, mark and words).
 */
import type { I18nKey } from "@stackra/i18n";

/** A product's word for one of the assistant parts' keys, or `undefined` for the neutral default. */
export type AssistantText = (
  key: I18nKey,
  values?: Readonly<Record<string, unknown>>,
) => string | undefined;
