/**
 * Stackra file contract:
 * Purpose: `REDACTED_FIELDS`, the field names `redact` always masks: credentials and the common personal data a log
 *          line must never carry. A host adds its own through `LoggingConfig.redaction.extraFields`.
 * Boundary: names in normalised form (lower case, letters and digits only); a key matches when its normalised form
 *           ends with one of them, so `apiKey`, `api_key`, `x-api-key` and `stripeApiKey` all match `apikey`. Internal:
 *           not exported from the entry. A bare `key` is not on the list on purpose: it is the action's locked key on
 *           every pipeline log line (`orders.order.create@1`), and `cacheKey` or `idempotencyKey` are not secrets; each
 *           secret key name is listed instead (`secretkey`, `signingkey`, `rootkey`, ...). STA-3977 (F9 of the 9
 *           December security audit) closed the gaps: key names, connection strings and DSNs, salts and credentials.
 * Runtime: isomorphic
 * Governing contract: ADR 0147 (decision 1: redaction with secret detection); ADR 0071; ADR 0184 (decision 5);
 *                     STA-3977 (F9).
 */

/** Credential and personal-data field names, normalised. */
export const REDACTED_FIELDS: readonly string[] = Object.freeze([
  "password",
  "passcode",
  "passphrase",
  "secret",
  "token",
  "apikey",
  "privatekey",
  "privatekeys",
  // secret key names: a bare `key` is the action's locked key, so each secret one is named (STA-3977 F9)
  "secretkey",
  "accesskey",
  "signingkey",
  "encryptionkey",
  "masterkey",
  "rootkey",
  "rootkeys",
  "datakey",
  "sessionkey",
  "hmackey",
  // connection strings and DSNs carry a password (`databaseUrl`, `DATABASE_URL`, `mainDbUrl`, `sentryDsn`)
  "dsn",
  "connectionstring",
  "databaseurl",
  "dburl",
  // crypto-shredding salts and any credential bundle
  "salt",
  "credential",
  "credentials",
  "authorization",
  "cookie",
  "creditcard",
  "cardnumber",
  "cvv",
  "cvc",
  "iban",
  "ssn",
  "email",
  "phone",
  "phonenumber",
  "address",
  "firstname",
  "lastname",
  "fullname",
  "dateofbirth",
  "birthdate",
]);
