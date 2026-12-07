/**
 * Stackra file contract:
 * Purpose: `FeatureField`, one field of a model, an input or a view that `stackra new model` and `stackra new
 *          migration` take from `--fields`, or that `stackra new action` reads back from a model: its property name,
 *          its column, its TypeScript type, whether it may be null, the decorators written above it, and for a `json`
 *          or `enum` field the import its type needs and (for an enum) its codes.
 * Boundary: type only.
 * Runtime: node
 * Governing contract: ADR 0294 (decision 20: snake_case columns, camelCase properties); ADR 0159 (explicit
 *                     nullability and a comment per column).
 */

/** One field of a model, an input or a view, as the feature kinds write and read it. */
export type FeatureField = {
  /** The camelCase property (`dueAt`). */
  readonly name: string;

  /** The snake_case column (`due_at`). */
  readonly column: string;

  /** The TypeScript type without `| null` (`string`, `number`, `boolean`, `Date`, `Json` or an enum's name). */
  readonly type: string;

  /** True when the column is nullable and the property is `T | null`. */
  readonly nullable: boolean;

  /** The decorator lines written above the property, without indentation (`@Str({ max: 255 })`). */
  readonly decorators: readonly string[];

  /** The one-sentence doc comment of the property. */
  readonly doc: string;

  /** The Blueprint call that adds the column, without nullability or comment (`t.string("title", 255)`). */
  readonly blueprint?: string;

  /**
   * The import the type needs, written `import type`: `Json` from `@stackra/contracts`, or an enum from the module's
   * `enums/` folder (`#modules/orders/enums/order-status.enum`). Absent for a built-in type.
   */
  readonly typeImport?: { readonly name: string; readonly from: string };

  /**
   * The codes of an enum field, in order (`["draft", "sent"]`): the scaffold writes its `Enum.of` file from them and
   * a test samples the first. Absent for any other type, and for an enum whose file could not be read.
   */
  readonly enumValues?: readonly string[];
};
