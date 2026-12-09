/**
 * Stackra file contract:
 * Purpose: `Optional<T>`, the constructor parameter type that asks for an optional dependency: the instance of `T`
 *          when the container binds it, else `undefined`, so a service can take a Logger, Metrics, AuditTrail or
 *          Tracer that a host may leave unbound.
 * Boundary: a type only. Gen reads it from the parameter type (the alias by name, declared in a Stackra package) and
 *           prints `optional(T)` in the wiring; the manifest records the dependency with `optional: true`. A
 *           TypeScript `?` alone is never optional: `logger?: Logger` stays required, and gen warns
 *           (`optional_dependency_unmarked`) until it is written `logger: Optional<Logger>`.
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decision 17, as amended on 9 Dec 2026: optional dependencies); ADR 0263; STA-3985.
 */

/**
 * `T` when the container binds it, else `undefined`. `T` may be a class, a port, `Named<Port, "x">` or a per-model
 * token type (`Repository<M>`).
 *
 * @example
 * constructor(gateway: PaymentGateway, logger: Optional<Logger>) {
 *   super();
 *   this.logger = logger; // Logger | undefined: call it as `this.logger?.warn(...)`
 * }
 */
export type Optional<T extends object> = T | undefined;
