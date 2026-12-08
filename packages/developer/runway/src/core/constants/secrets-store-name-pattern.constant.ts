/**
 * Stackra file contract:
 * Purpose: `SECRETS_STORE_NAME_PATTERN`, the one rule a Cloudflare Secrets Store secret name keeps on its way from the
 *          vault into the store (`^[a-z0-9_]+$`: lower-case letters, digits and underscores). The same rule in words
 *          is `SECRETS_STORE_NAME_RULE`, for every message that refuses a name.
 * Boundary: a constant only; names, never a value. The runway schema (`secretsStore.secrets`) and the sync preflight
 *           (`checkSecretsStoreSync`) both read it, so a name the deploy binds and a name the vault syncs are judged
 *           by one rule.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (decision 8: Worker secrets or the Secrets Store); ADR 0173 (names in git, values
 *                     never); STA-3698 (a trailing dot and a missing secret broke the Tanel launch sync).
 */

/**
 * A Secrets Store secret name: lower-case letters, digits and underscores, at least one character. A trailing dot
 * (`agentic_ops_staff_emails.`), a hyphen or an upper-case letter breaks the vault's sync into the store.
 */
export const SECRETS_STORE_NAME_PATTERN = /^[a-z0-9_]+$/;
