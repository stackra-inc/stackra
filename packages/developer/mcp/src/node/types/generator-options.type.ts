/**
 * Stackra file contract:
 * Purpose: `GeneratorOptions`, what a generator needs besides its input: the repository root, how a model's table is
 *          named, how gen runs over the member, and gen's published refusal catalogue for the explanations.
 * Boundary: type only. `tableName` and `refusals` come from `@stackra/gen`, which the host passes in (the CLI does), so
 *           this package keeps no compiler dependency.
 * Runtime: node
 * Governing contract: STA-3294 questions 7 and 8; ADR 0282 (decision 5).
 */
import type { CommandOutcome } from "#node/types/command-outcome.type";
import type { LocalRefusal } from "#node/types/local-refusal.type";

/** The options of `runGenerator`. */
export type GeneratorOptions = {
  /** The repository root; the working directory by default. */
  readonly root?: string;

  /**
   * The schema-qualified table of a model (`tableName("orders", "OrderLine")` is `orders.order_lines`), gen's own
   * `tableName`. Without it the model generator refuses (`table_name_unavailable`), since a migration must name the
   * table gen derives.
   */
  readonly tableName?: (module: string, className: string) => string;

  /** Runs `stackra gen` over the member at the given root; spawns the `stackra` binary there by default. */
  readonly gen?: (memberRoot: string) => Promise<CommandOutcome>;

  /** Gen's published refusal catalogue (`refusalDocument().refusals`), used to explain the codes gen printed. */
  readonly refusals?: readonly LocalRefusal[];
};
