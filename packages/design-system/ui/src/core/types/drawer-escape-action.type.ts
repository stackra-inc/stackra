/**
 * Stackra file contract:
 * Purpose: `DrawerEscapeAction`, what Escape does in a drawer, in the order it is decided: `none` (a layer under
 *          another), `picker` (the open picker closes, the drawer stays), `prompt` (the discard question goes away and
 *          the edits stay), `ask` (the discard question shows) or `close` (the drawer closes).
 * Boundary: types only; `drawerEscapeActionOf` returns one.
 * Runtime: isomorphic
 * Governing contract: ADR 0305 (one declaration per file); STA-3051.
 */

/** What Escape does in a drawer. */
export type DrawerEscapeAction = "none" | "picker" | "prompt" | "ask" | "close";
