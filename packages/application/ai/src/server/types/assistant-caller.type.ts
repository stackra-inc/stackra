/**
 * Stackra file contract:
 * Purpose: `AssistantCaller`, the signed-in person a connection acts for: the acting principal (`Actor`, the human at
 *          the end of its on-behalf-of chain), the scope node it acts in, and the locale its words come in.
 * Boundary: a type only. The host authenticates the session cookie and passes the caller; a socket without a cookie
 *           gets it from the single-use ticket in its `hello`. Tenancy and scope come from `@stackra/contracts`'
 *           `Actor` and `ScopeRef`, never from anything the client sends.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 28 and the sign-in ticket of the amendment of 2026-12-05).
 */
import type { Actor, ScopeRef } from "@stackra/contracts";

/** The person a connection acts for. */
export interface AssistantCaller {
  /** The acting principal; the human is the end of its `onBehalfOf` chain. */
  readonly actor: Actor;

  /** The scope node the person acts in; absent for a platform caller. */
  readonly scope?: ScopeRef | undefined;

  /** The person's locale (`en`, `ar`), for fixed answers and the instructions. */
  readonly locale?: string | undefined;
}
