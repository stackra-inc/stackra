/**
 * Stackra file contract:
 * Purpose: `SourceReader`, what `createSourceReader` hands discovery: one reader per kind of record (a kind class, a
 *          shape, an enum, a shell slot, a slot fill, a file's exports, the client imports) over one opened program, plus the refusals it collected.
 * Boundary: a type only. Every reader returns plain IR records; nodes, symbols and types never leave the reader.
 * Runtime: node
 * Governing contract: ADR 0294 (decisions 16, 20, 25 and 26); ADR 0305 (rules 5 to 13 and 42); STA-1293 (client imports);
 *                     ADR 0438 (slots and fills).
 */
import type { DeclaredClass } from "#core/types/declared-class.type";
import type { DeprecatedTraitIR } from "#core/types/deprecated-trait-ir.type";
import type { EnumIR } from "#core/types/enum-ir.type";
import type { FileExports } from "#core/types/file-exports.type";
import type { GenError } from "#core/types/gen-error.type";
import type { ShapeIR } from "#core/types/shape-ir.type";
import type { SlotFillIR } from "#core/types/slot-fill-ir.type";
import type { SlotIR } from "#core/types/slot-ir.type";
import type { TsNode } from "#node/types/ts-node.type";

/** The readers of one program. */
export interface SourceReader {
  /** The member's own source files, sorted by path; tests only when asked for. */
  readonly sources: readonly TsNode[];

  /** The kind classes of a file, in source order. */
  classes: (file: TsNode) => DeclaredClass[];

  /** The shapes of a file, in source order. */
  shapes: (file: TsNode) => ShapeIR[];

  /** The exported `defineSlot` declarations of a file (ADR 0438); reports `slot_options_not_constant`. */
  slots: (file: TsNode) => SlotIR[];

  /** The exported `fillSlot` declarations of a file (ADR 0438); reports `slot_options_not_constant`. */
  fills: (file: TsNode) => SlotFillIR[];

  /** The `Enum.of` declarations of a file. */
  enums: (file: TsNode) => EnumIR[];

  /**
   * The exported `createTrait` declarations of a file that carry a `deprecated` option (STA-2836); reports
   * `deprecation_not_constant`, `deprecation_invalid` and `deprecation_window_short`.
   */
  deprecatedTraits: (file: TsNode) => DeprecatedTraitIR[];

  /** The exported declarations of a file; reports `two_declarations_in_file`. */
  exports: (file: TsNode) => FileExports;

  /** The services any own source file (tests included) imports from `#stackra/clients/<service>`, by service. */
  clientImports: () => { readonly service: string; readonly file: string }[];

  /** The module specifiers each package is imported by across the own source files (tests included), by package name. */
  packageImports: () => Map<string, Set<string>>;

  /**
   * The `DriverRegistry` keys an authored augmentation of `@stackra/container` declares anywhere in the program (the
   * member's or a dependency's source or published types), sorted; generated files under `.stackra/` never count.
   */
  driverRegistryKeys: () => string[];

  /** Every refusal reported so far. */
  readonly errors: readonly GenError[];
}
