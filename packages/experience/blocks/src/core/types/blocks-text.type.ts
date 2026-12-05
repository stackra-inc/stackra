/**
 * Stackra file contract:
 * Purpose: `BlocksText`, the package's translator as the shared helpers take it: a typed i18n key and its values in,
 *          the words in the reader's locale out.
 * Boundary: a type only; the web and native hooks build it from `@stackra/ui`'s `useCatalogueText`, so the helpers in
 *           `#core` never import React or a runtime's UI.
 * Runtime: isomorphic
 * Governing contract: ADR 0080 (typed i18n keys); ADR 0305 (rules 10 and 12: one declaration per file); ADR 0538
 *                     (decision 36).
 */
import type { I18nKey } from "@stackra/i18n";

/** The package's translator. */
export type BlocksText = (key: I18nKey, values?: Readonly<Record<string, unknown>>) => string;
