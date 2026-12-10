/**
 * Stackra file contract:
 * Purpose: Stand-in barrel: the `.` entry of @stackra/validation, which has several public files, until `stackra gen`
 *          writes the entry barrels (STA-339). The old `./runtime` entry is folded in (owner Q4).
 * Boundary: names each re-export and declares nothing. The shipped schemas of @stackra/contracts' object types
 *           (`Actor$`, `ScopeRef$`, `Signature$`, `SignerPublicKey$`), `Address$` and the market-pack format schemas
 *           (`AddressFormat$`, `IdentifierFormat$`, `NationalIdFormats$`, STA-1269) are public, under their generated
 *           names, because contracts carries no zod (STA-1284). `Enum` is @stackra/contracts' (Q1); `money` and
 *           `currencyCode` are @stackra/money's (Q5). The registry, the kind lists, the other shipped schemas, `deriveShape`, the check
 *           algorithms (`luhnValid`, `mod97Valid`, `centuryBirthDateValid`) and the code digest stay internal.
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decision 15); the STA-347 stand-in barrel decision; ADR 0127 2026-10-24 note.
 */
export { Schema } from "#core/bases/schema.base";
export { IdentifierCheck } from "#core/enums/identifier-check.enum";
export { OneTimeCodeResult } from "#core/enums/one-time-code-result.enum";
export { OutputAudience } from "#core/enums/output-audience.enum";
export { Page } from "#core/constants/page.constant";
export { ACTOR_SCHEMA as Actor$ } from "#core/constants/actor-schema.constant";
export { ADDRESS_SCHEMA as Address$ } from "#core/constants/address-schema.constant";
export { ADDRESS_FORMAT_SCHEMA as AddressFormat$ } from "#core/constants/address-format-schema.constant";
export { IDENTIFIER_FORMAT_SCHEMA as IdentifierFormat$ } from "#core/constants/identifier-format-schema.constant";
export { NATIONAL_ID_FORMATS_SCHEMA as NationalIdFormats$ } from "#core/constants/national-id-formats-schema.constant";
export { SCOPE_REF_SCHEMA as ScopeRef$ } from "#core/constants/scope-ref-schema.constant";
export { SIGNATURE_SCHEMA as Signature$ } from "#core/constants/signature-schema.constant";
export { SIGNER_PUBLIC_KEY_SCHEMA as SignerPublicKey$ } from "#core/constants/signer-public-key-schema.constant";
export { Classified } from "#core/decorators/classified.decorator";
export { Deprecated } from "#core/decorators/deprecated.decorator";
export { Field } from "#core/decorators/field.decorator";
export { Hidden } from "#core/decorators/hidden.decorator";
export { ShownOnce } from "#core/decorators/shown-once.decorator";
export { Int } from "#core/decorators/int.decorator";
export { List } from "#core/decorators/list.decorator";
export { Lowercase } from "#core/decorators/lowercase.decorator";
export { Num } from "#core/decorators/num.decorator";
export { Renamed } from "#core/decorators/renamed.decorator";
export { Str } from "#core/decorators/str.decorator";
export { Trim } from "#core/decorators/trim.decorator";
export { Unclassified } from "#core/decorators/unclassified.decorator";
export { Visible } from "#core/decorators/visible.decorator";
export { address } from "#core/functions/address.function";
export { checkIdentifier } from "#core/functions/check-identifier.function";
export { constantTimeEqual } from "#core/functions/constant-time-equal.function";
export { countryCode } from "#core/functions/country-code.function";
export { duration } from "#core/functions/duration.function";
export { e164 } from "#core/functions/e164.function";
export { geoLine } from "#core/functions/geo-line.function";
export { geoPoint } from "#core/functions/geo-point.function";
export { geoPolygon } from "#core/functions/geo-polygon.function";
export { gtin } from "#core/functions/gtin.function";
export { gtinCheckDigit } from "#core/functions/gtin-check-digit.function";
export { identifier } from "#core/functions/identifier.function";
export { isGtin } from "#core/functions/is-gtin.function";
export { issueOneTimeCode } from "#core/functions/issue-one-time-code.function";
export { isoDateTime } from "#core/functions/iso-date-time.function";
export { json } from "#core/functions/json.function";
export { OmitType } from "#core/functions/omit-type.function";
export { PartialType } from "#core/functions/partial-type.function";
export { PickType } from "#core/functions/pick-type.function";
export { publicId } from "#core/functions/public-id.function";
export { registerSchemas } from "#core/functions/register-schemas.function";
export { schemaOf } from "#core/functions/schema-of.function";
export { withDefault } from "#core/functions/with-default.function";
export { tableInput } from "#core/functions/table-input.function";
export { url } from "#core/functions/url.function";
export { nationalId } from "#core/functions/national-id.function";
export { normalizeIdentifier } from "#core/functions/normalize-identifier.function";
export { validate } from "#core/functions/validate.function";
export { verifyOneTimeCode } from "#core/functions/verify-one-time-code.function";
export { CursorInput } from "#core/schemas/cursor-input.schema";
export { TableInput } from "#core/schemas/table-input.schema";
export type { Address } from "#core/types/address.type";
export type { AddressField } from "#core/types/address-field.type";
export type { AddressFormat } from "#core/types/address-format.type";
export type { Assert } from "#core/types/assert.type";
export type { CountryCode } from "#core/types/country-code.type";
export type { E164 } from "#core/types/e164.type";
export type { IdentifierFormat } from "#core/types/identifier-format.type";
export type { NationalId } from "#core/types/national-id.type";
export type { OneTimeCodePolicy } from "#core/types/one-time-code-policy.type";
export type { OneTimeCodeRecord } from "#core/types/one-time-code-record.type";
export type { Party } from "#core/types/party.type";
export type { FieldDecorator } from "#core/types/field-decorator.type";
export type { TranslatedStrings } from "#core/types/translated-strings.type";
export type { DefaultLiteral } from "#core/types/default-literal.type";
export type { Fields } from "#core/types/fields.type";
export type { InputFields } from "#core/types/input-fields.type";
export type { Same } from "#core/types/same.type";
export type { ShapeClass } from "#core/types/shape-class.type";
export type { VisibleOptions } from "#core/types/visible-options.type";
