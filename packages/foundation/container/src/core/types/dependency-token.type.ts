/**
 * Stackra file contract:
 * Purpose: `DependencyToken`, one entry of a generated `deps` list: a token (a class, or `named(Port, "x")`), an
 *          optional dependency (`optional(token)`), or `Container` itself for a class that injects the container.
 * Boundary: a type only; the container builds a class with one argument per entry, in order.
 * Runtime: isomorphic
 * Governing contract: ADR 0263 (decision 11); ADR 0294 (decision 17, as amended on 9 Dec 2026); STA-3985.
 */
import type { Container } from "#core/services/container.service";
import type { OptionalToken } from "#core/types/optional-token.type";
import type { Token } from "#core/types/token.type";

/** One constructor dependency as a wiring lists it. */
export type DependencyToken = Token | OptionalToken | typeof Container;
