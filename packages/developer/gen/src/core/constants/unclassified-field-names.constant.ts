/**
 * Stackra file contract:
 * Purpose: `UNCLASSIFIED_FIELD_NAMES`, the name heuristic of the gen rule `field_unclassified`: the endings of a model
 *          field name that looks personal (`email`, `phoneNumber`, `dateOfBirth`) or secret (`apiKey`, `tokenHash`,
 *          `wrapped`), so such a field must carry `@Classified` (or `@Classify`) or say why not with `@Unclassified`.
 * Boundary: endings of a name in the form `normalisedFieldName` gives (lower case, letters and digits only), matched
 *           with `endsWith`, the way the logger's `REDACTED_FIELDS` match. A list a reviewer can read, never a regular
 *           expression: a count field (`inputTokens`) or a reference to a secret by name (`secretName`) does not end
 *           with one of them, so it is not caught.
 * Runtime: isomorphic
 * Governing contract: ADR 0147 (amendment 2026-12-09, STA-3957: classification coverage); ADR 0134 (classification);
 *                     ADR 0494 (credential).
 */

/** Name endings of personal data: a field ending with one names a person or a way to reach one. */
const PERSONAL: readonly string[] = [
  "email",
  "emailaddress",
  "phone",
  "phonenumber",
  "mobile",
  "firstname",
  "lastname",
  "fullname",
  "givenname",
  "familyname",
  "dateofbirth",
  "birthdate",
  "birthday",
  "streetaddress",
  "postaladdress",
  "homeaddress",
  "ipaddress",
  "nationalid",
  "passportnumber",
  "ssn",
  "iban",
  "cardnumber",
];

/** Name endings of secrets: a field ending with one holds, wraps or derives a credential. */
const SECRET: readonly string[] = [
  "token",
  "tokenhash",
  "secret",
  "password",
  "passwordhash",
  "passcode",
  "passphrase",
  "apikey",
  "privatekey",
  "signingkey",
  "credential",
  "credentials",
  "otp",
  "wrapped",
  "wrappedkey",
];

/** Every name ending the rule checks, personal first. */
export const UNCLASSIFIED_FIELD_NAMES: readonly string[] = Object.freeze([...PERSONAL, ...SECRET]);
