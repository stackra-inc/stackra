/**
 * Stackra file contract:
 * Purpose: `LOCALIZED_WORDS_SCHEMA`, the zod schema of words a product writes in several languages for its assistant
 *          (a name, a greeting, a starter): a BCP 47 locale (`en`, `ar-SA`) to a non-empty text of at most 500
 *          characters, with at least one locale.
 * Boundary: a zod constant shared by the configuration schemas. Product words only: the kit's own words come from
 *           `@stackra/i18n` (ADR 0538 decision 36), never from configuration.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 3 and 31); the approved kit plan, section 5 (`L10n`).
 */
import { z } from "zod";

/** Words per locale. */
export const LOCALIZED_WORDS_SCHEMA = z
  .record(z.string().regex(/^[a-z]{2,3}(?:-[A-Za-z0-9]{2,8})*$/), z.string().min(1).max(500))
  .refine((words) => Object.keys(words).length > 0, { message: "at least one locale" });
