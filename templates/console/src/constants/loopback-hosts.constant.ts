/**
 * Stackra file contract:
 * Purpose: `LOOPBACK_HOSTS`, the host names that are this machine: the only hosts on which the shell trades a
 *          development one-time code for a session.
 * Boundary: data only; `exchangeDevCode` reads it. A tunnel host or a LAN address is never here (ADR 0436 amendment of
 *           2026-12-04, decision 7: off under `--tunnel`).
 * Runtime: browser
 * Governing contract: ADR 0436 (amendment of 2026-12-04, decision 7).
 */

/** The loopback host names, as `URL.hostname` spells them. */
export const LOOPBACK_HOSTS: readonly string[] = Object.freeze(["localhost", "127.0.0.1", "[::1]"]);
