/**
 * Stackra file contract:
 * Purpose: `ConnectionFields<C>`, the fields a connection class declares (plain and `@Secret`), without the members
 *          every connection shares, without methods and without read-only members: what `connect` and
 *          `makeConnection` take.
 * Boundary: a type only. Iterating `keyof C` keeps each field's optional modifier. A read-only member (a getter with
 *           no setter, such as a store-account connection's `store`, or a `readonly` property) is the class's own
 *           answer, never a value the connect form asks for or the store keeps, so it is left out (STA-3666).
 * Runtime: isomorphic
 * Governing contract: ADR 0308 (rule 2: a connection's tenant or user values are plain and `@Secret` fields).
 */
import type { Connection } from "#core/bases/connection.base";

/**
 * `A` when `X` and `Y` are the same type (read-only modifiers included), else `B`: the generic-function comparison
 * is the one test TypeScript offers that tells `{ readonly k: T }` from `{ k: T }`.
 */
type IfEquals<X, Y, A, B> =
  (<T>() => T extends X ? 1 : 2) extends <T>() => T extends Y ? 1 : 2 ? A : B;

/**
 * The declared fields of connection `C`.
 *
 * @example
 * type F = ConnectionFields<ResendConnection>; // { apiKey: string; fromAddress: Email; webhookSecret: string }
 */
export type ConnectionFields<C extends Connection> = {
  [
    K in keyof C as K extends keyof Connection
      ? never
      : C[K] extends (...args: never[]) => unknown
        ? never
        : // A read-only member is the class's own answer, not a form field.
          IfEquals<{ [P in K]: C[K] }, { -readonly [P in K]: C[K] }, K, never>
  ]: C[K];
};
