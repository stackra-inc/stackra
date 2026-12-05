/**
 * Stackra file contract:
 * Purpose: tests of `attachmentRefusalKey` (follow-up of STA-3331): every refusal the attachment checks give has words,
 *          in all seven languages the package ships.
 * Boundary: unit tier, pure; reads the shipped catalogues.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0403 (seven languages); STA-3331.
 */
import { describe, expect, it } from "@stackra/testing";

import { attachmentRefusalKey } from "#core/functions/attachment-refusal-key.function";

import ar from "../../../../assets/lang/ar/blocks.json";
import de from "../../../../assets/lang/de/blocks.json";
import en from "../../../../assets/lang/en/blocks.json";
import es from "../../../../assets/lang/es/blocks.json";
import fr from "../../../../assets/lang/fr/blocks.json";
import it_ from "../../../../assets/lang/it/blocks.json";
import nl from "../../../../assets/lang/nl/blocks.json";

/** Every refusal reason of `AttachmentCheck`. */
const REASONS = [
  "disabled",
  "empty",
  "kind_not_allowed",
  "too_large",
  "too_many",
  "content_mismatch",
  "image_too_large",
  "image_unreadable",
  "conversion_failed",
] as const;

describe("attachmentRefusalKey", () => {
  it.each(REASONS)("names words for %s in all seven languages", (reason) => {
    const key = attachmentRefusalKey(reason);
    expect(String(key)).toBe(`blocks::attachment.${reason}`);
    for (const catalogue of [en, ar, de, es, fr, it_, nl])
      expect((catalogue.attachment as Record<string, string>)[reason]).toBeTruthy();
  });
});
