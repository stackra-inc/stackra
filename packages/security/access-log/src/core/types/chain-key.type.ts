/**
 * Stackra file contract:
 * Purpose: `ChainKey`, one HMAC-SHA-256 key of the audit chains (STA-3977 F1): the key id a link stores in `key_id`
 *          and the non-extractable Web Crypto key that signs and checks the links made with it.
 * Boundary: a type only. `chainKeyOf` builds one from the vault secret; nothing reads the key bytes after the import.
 *           The id is derived from the secret (`k` and 16 hex characters of a domain-separated SHA-256), so it names
 *           the key without revealing it, and a rotation gives a new id with no extra setting.
 * Runtime: isomorphic
 * Governing contract: ADR 0212 (decision 3: tamper evidence, keyed by the 2026-12-09 amendment); ADR 0173 (secrets
 *                     are names; no value is logged); STA-3977.
 */

/** One audit chain key. */
export interface ChainKey {
  /** The key id a keyed link stores (`k` and 16 lowercase hex characters). */
  readonly id: string;

  /** The HMAC-SHA-256 key, not extractable. */
  readonly key: CryptoKey;
}
