/**
 * Stackra file contract:
 * Purpose: `TypeDesc`, the shape compiler's reading of one field type: what the TypeScript type of a shape field
 *          means as a wire and schema type, read from the declared type node first and the checker second.
 * Boundary: a type only; the analyser produces it and the zod and JSON Schema emitters consume it. A type the grammar
 *           does not allow never becomes a `TypeDesc`: the analyser reports a `shape_*` error instead.
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decisions 4 and 26: the TypeScript type is the rule); the STA-335 type-to-schema spike;
 *                     ADR 0162 (decision 2: `Translated` per-locale values); ADR 0222 (decision 2: `Upload<Bucket>`
 *                     tokens); STA-1290 (a `@stackra/*` type with a shipped `X$` is the `shipped` kind); STA-1293 (a hatch
 *                     carries its imports, type-only ones marked); STA-1365 (`I18nKey` is the `i18n_key` brand); ADR 0133
 *                     (decision 2, as amended 2026-11-26: `Decimal` and `bigint` are the exact number kinds, STA-1414).
 */

/** The meaning of one shape field type. */
export type TypeDesc =
  | { readonly kind: "string" }
  /** A `number`: a float with `@Num`, a 32-bit whole number with `@Int`. Never an exact decimal or a 64-bit integer. */
  | { readonly kind: "number" }
  /** `@stackra/contracts`' `Decimal`: exact decimal text on the wire and in code, a Postgres `numeric` in a model. */
  | { readonly kind: "decimal" }
  /** `bigint`: digit text on the wire (JSON has no 64-bit integer), a `bigint` in code, a Postgres `bigint`. */
  | { readonly kind: "bigint" }
  | { readonly kind: "boolean" }
  /** `Date`: ISO 8601 with an offset on the wire. */
  | { readonly kind: "date" }
  /** `Money`: `{ minor, currency }` on the wire. */
  | { readonly kind: "money" }
  /** `Json`: any JSON value. */
  | { readonly kind: "json" }
  /**
   * `@stackra/contracts`' `GeoPoint`, `GeoPolygon` or `GeoLine`: `{ latitude, longitude }` or a list of them on the
   * wire, a PostGIS `geography(<shape>,4326)` column in a model (ADR 0314).
   */
  | { readonly kind: "geo"; readonly shape: "point" | "polygon" | "line" }
  /** `Duration`: a canonical ISO 8601 duration. */
  | { readonly kind: "duration" }
  /**
   * A per-locale text: `@stackra/model`'s `Translated` (`value`) or `@stackra/validation`'s structural
   * `TranslatedStrings` (`strings`). Both are a locale-tag-to-text map on the wire; `@Str` rules apply to each text.
   */
  | { readonly kind: "translated"; readonly form: "value" | "strings" }
  /** `Upload<Bucket>` (`@stackra/media`): an upload token `{ id: "upl_…" }`; `bucket` is the bucket class, if named. */
  | { readonly kind: "upload"; readonly bucket?: string }
  /** A branded string: `Url`, `Email`, `CurrencyCode` or `I18nKey` (a lang key, STA-1365). */
  | { readonly kind: "brand"; readonly brand: "url" | "email" | "currency_code" | "i18n_key" }
  /**
   * `PublicId<"ord">` (`prefix`); `PublicId<"crl" | "prl">` (`prefixes`, `prefix` empty); a bare `PublicId`, a
   * polymorphic reference with any registered prefix (`prefix` empty, no `prefixes`).
   */
  | {
      readonly kind: "public_id";
      readonly prefix: string;
      readonly prefixes?: readonly string[];
    }
  /** An `Enum.of` type: its codes in source order, and the module that declares it when it is the member's own. */
  | {
      readonly kind: "enum";
      readonly name: string;
      readonly values: readonly string[];
      readonly module?: string;
    }
  /** `DriverName<Port>`: the driver names registered for the port, sorted. */
  | { readonly kind: "driver_name"; readonly port: string; readonly values: readonly string[] }
  /** Another shape class of the member, by module and class name. */
  | { readonly kind: "schema"; readonly name: string; readonly module: string }
  | { readonly kind: "array"; readonly element: TypeDesc }
  /** `Record<string, T>`. */
  | { readonly kind: "record"; readonly value: TypeDesc }
  /**
   * A `@stackra/*` type (class, interface, alias or union) whose package ships `X$`: the schema is imported from
   * `from` (an isomorphic entry) as `${name}$`, never compiled again.
   */
  | { readonly kind: "shipped"; readonly name: string; readonly from: string }
  /** A union of shape classes, discriminated by one enum-case field. */
  | {
      readonly kind: "union";
      readonly discriminator: string;
      readonly members: readonly { readonly name: string; readonly module: string }[];
    }
  /**
   * The `@Field(zod)` escape hatch: the zod source as written, and the named imports of the source file it uses as
   * `[name, module specifier]` (`countryCode` from `@stackra/validation`), so the generated schema imports them too; a
   * third `true` marks a type-only import (`RouteKey` in `z.custom<RouteKey>(...)`), imported as a type.
   */
  | {
      readonly kind: "hatch";
      readonly source: string;
      readonly imports?: readonly (readonly [name: string, from: string, typeOnly?: true])[];
    };
