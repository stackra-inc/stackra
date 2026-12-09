/**
 * Stackra file contract:
 * Purpose: `TokenRef`, one constructor dependency gen read from a parameter's declared type: a class, a named
 *          instance of a port (`Named<Port, "primary">`), or a per-model token (`Repository<Order>` is
 *          `repositoryOf(Order)`, `Journal<LedgerEntry>` is `journalOf(LedgerEntry)`), each possibly optional
 *          (`Optional<T>`: the container passes `undefined` when nothing binds it, STA-3985).
 * Boundary: a type only. The wiring prints it as the class, as `named(Port, "x")` or as `repositoryOf(Model)`, wrapped
 *           in `optional(...)` when it is optional, and the manifest records `optional: true`; no
 *           reflection is involved (ADR 0227 2026-10-24 note).
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decision 17: classes are the only tokens; as amended on 9 Dec 2026, optional
 *                     dependencies); ADR 0263; ADR 0097 (`repositoryOf`); STA-3985.
 */
import type { ClassRef } from "#core/types/class-ref.type";

/** One constructor token. */
export interface TokenRef {
  /** The class, which is the token. */
  readonly class: ClassRef;

  /** The instance name of `Named<Port, "x">`. */
  readonly named?: string;

  /** The token factory of a per-model token (`repositoryOf`, `journalOf`); `class` is then the model. */
  readonly of?: ClassRef;

  /** Set when `class` is a port (it extends `Port`): the unbound-port check reads it; never printed or recorded. */
  readonly port?: true;

  /**
   * Set when the parameter is typed `Optional<T>`: printed as `optional(...)`, recorded as `optional: true`, and never
   * judged by `port_unbound` or a Workers `unbound` refusal (STA-3985). A TypeScript `?` alone never sets it.
   */
  readonly optional?: true;
}
