/**
 * Stackra file contract:
 * Purpose: `LOCALIZED_TEXT_SCHEMA`, the zod shape of a catalogue text: a non-empty text per locale, with English and
 *          Arabic always present.
 * Boundary: data only; every text of `REQUIREMENT_DEFINITION_SCHEMA` uses it, so a pack missing an Arabic text is
 *           refused when it is resolved, not shown half-translated.
 * Runtime: isomorphic
 * Governing contract: STA-3735 (English and Arabic, RTL).
 */
import { z } from "zod";

/** At least `en` and `ar`; other locales are optional and fall back to `en` (`catalogueTextIn`). */
export const LOCALIZED_TEXT_SCHEMA = z
  .record(z.string().min(2).max(10), z.string().trim().min(1).max(2000))
  .refine((text) => typeof text["en"] === "string" && typeof text["ar"] === "string", {
    message: "A catalogue text needs both `en` and `ar`",
  });
