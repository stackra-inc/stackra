/**
 * Stackra file contract:
 * Purpose: `FieldIR`, one data field of a shape class as the shape compiler read it: its name, its type, whether it
 *          is optional or nullable, its rules, its default and its `@Classified` class, and whether a package config
 *          override narrows it (STA-3603).
 * Boundary: a type only. Relations (model fields with a relation decorator) are not fields here: they belong to the
 *           entity emitter of the data wave.
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decisions 4 and 26); ADR 0134 (classification); ADR 0131 (decision 4: `@Deprecated`).
 */
import type { Deprecation } from "@stackra/contracts";

import type { FieldDefault } from "#core/types/field-default.type";
import type { FieldRule } from "#core/types/field-rule.type";
import type { TypeDesc } from "#core/types/type-desc.type";

/** One shape field. */
export interface FieldIR {
  /** The property name. */
  readonly name: string;

  /** Declared with `?:`, compiled to `.exactOptional()`. */
  readonly optional: boolean;

  /** The type includes `| null`. */
  readonly nullable: boolean;

  /** The field type. */
  readonly type: TypeDesc;

  /** The constraint decorators, in source order. */
  readonly rules: readonly FieldRule[];

  /** The constant default of the most derived initializer, when there is one. */
  readonly default?: FieldDefault;

  /** The previous field name `@Renamed(old)` records, when the field was renamed. */
  readonly renamed?: string;

  /** The deprecation `@Deprecated({ since, sunset, replacement })` records on the field (STA-2836). */
  readonly deprecated?: Deprecation;

  /** The `DataClassification` code `@Classified(...)` gives the field (`personal`), when it has one (stackra-262). */
  readonly classified?: string;

  /**
   * The reason `@Unclassified("...")` gives for a personal- or secret-looking field that needs no class, when the
   * field carries one (STA-3957); `checkUnclassifiedFields` refuses such a field with neither.
   */
  readonly unclassified?: string;

  /**
   * `@Secret("NAME", { refuse, environments })`: the secret's name, the value prefixes refused per environment and the
   * environments that need it, as constants (ADR 0173 amendment 2026-11-04, STA-2104).
   */
  readonly secret?: {
    readonly name: string;
    readonly refuse?: Readonly<Record<string, readonly string[]>>;
    readonly environments?: readonly string[];
  };

  /** `@Hidden`: the field never goes out on the wire, so `X$` and the manifest's JSON Schema leave it out (stackra-260). */
  readonly hidden?: true;

  /** `@ShownOnce`: the caller sees the field once; the idempotency store never keeps it (STA-2568). */
  readonly shownOnce?: true;

  /**
   * A package config override narrows the field to fewer literals than the package's (`override target: "delivery"`
   * over `"messages" | "delivery"`), or adds a literal-union field the package has not: `X$` writes the field's own
   * schema, not the base's `BaseX$.shape.<field>`, so its output matches the class (STA-3603).
   */
  readonly narrowed?: true;
}
