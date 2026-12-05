/**
 * Stackra file contract:
 * Purpose: `attachmentRefusalKey(reason)`, the words key of an attachment refusal (`blocks::attachment.<reason>`), for
 *          the composer to tell the person why a file was not attached.
 * Boundary: pure; the record's type makes a refusal reason without words a compile error, so a new reason in
 *           `AttachmentCheck` cannot ship silently. The words ship in seven languages.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 36: the kit's own words); ADR 0403 (seven languages); STA-3331.
 */
import type { AttachmentCheck } from "@stackra/ai/contracts";
import type { I18nKey } from "@stackra/i18n";

import { BLOCKS_KEYS } from "#core/constants/blocks-keys.constant";

/** A refusal reason. */
type Reason = Extract<AttachmentCheck, { readonly ok: false }>["reason"];

/** A: the attachment words. */
const A = BLOCKS_KEYS.blocks.attachment;

/** The words key of each reason. */
const KEYS: Readonly<Record<Reason, I18nKey>> = Object.freeze({
  disabled: A.disabled,
  empty: A.empty,
  kind_not_allowed: A.kind_not_allowed,
  too_large: A.too_large,
  too_many: A.too_many,
  content_mismatch: A.content_mismatch,
  image_too_large: A.image_too_large,
  image_unreadable: A.image_unreadable,
  conversion_failed: A.conversion_failed,
});

/**
 * The words key of a refusal.
 *
 * @param reason - why the file was refused.
 * @returns the key of its words.
 * @example
 * t(attachmentRefusalKey("too_large")); // "This file is too large to attach."
 */
export function attachmentRefusalKey(reason: Reason): I18nKey {
  return KEYS[reason];
}
