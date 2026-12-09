/**
 * Stackra file contract:
 * Purpose: `VISITOR_SIGNING_SECRETS`, the vault secrets every product's services read to give an anonymous visitor one
 *          id across requests (`@stackra/app`'s `VisitorConfig`: `STACKRA_VISITOR_SIGNING_KEY` and its rotation slot
 *          `STACKRA_VISITOR_SIGNING_KEY_PREVIOUS`), with the format Runway makes each in. `vaultLayoutOf` adds both to
 *          every environment's layout unless the `vault` section declares them, so `runway vault ensure` (the
 *          generated-secrets step) makes them once; `checkVisitorSigningKey` refuses a deployed environment the section
 *          leaves them out of (STA-3968).
 * Boundary: names and formats only, never a value. Without the key every anonymous call is a new visitor: a guest's
 *           records (a cart) do not follow it, and nothing ties its calls together. The rate limits of an anonymous
 *           caller key by its network address either way (ADR 0217 amendment of 2026-12-09).
 * Runtime: isomorphic
 * Governing contract: ADR 0525 (amendment of 2026-12-09: Runway provisions the vault); ADR 0173 (secrets); ADR 0217
 *                     (amendment of 2026-12-09, STA-3968); STA-2025.
 */
import { SecretFormat } from "#core/enums/secret-format.enum";

/** The visitor signing key and its rotation slot, each with the format Runway makes it in. */
export const VISITOR_SIGNING_SECRETS = Object.freeze([
  Object.freeze({
    name: "STACKRA_VISITOR_SIGNING_KEY",
    generate: SecretFormat.HmacKey,
    comment:
      "signs an anonymous visitor's id (STA-2025, STA-3968); made once by runway vault ensure",
  }),
  Object.freeze({
    name: "STACKRA_VISITOR_SIGNING_KEY_PREVIOUS",
    generate: SecretFormat.RotationSlot,
    comment: "the visitor signing key's rotation slot; holds the old key during a rotation",
  }),
]);
