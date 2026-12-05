/**
 * Stackra file contract:
 * Purpose: `SPEECH_GRANTS`, the speech grants this package minted, so a hand-built object, a cast or a copy is told
 *          apart from a real one.
 * Boundary: a module-private `WeakSet`, never exported from the package; `mintSpeechGrant` adds to it and
 *           `assertSpeechGrant` reads it. A grant leaves memory with the request it was put on.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 26 and 27); ADR 0305 (rules 10 and 12).
 */

/** The grants this package minted. */
export const SPEECH_GRANTS = new WeakSet<object>();
