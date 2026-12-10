/**
 * Stackra file contract:
 * Purpose: `MIGRATIONS_PROBE_TIMEOUT`, the longest the `migrations` readiness check may take (STA-3956): five
 *          seconds, past which it reports `down` instead of holding `/readyz` open on a database that does not answer.
 * Boundary: data only; one value for the check, longer than the database indicator's two-second `select 1` because it
 *           reads the ledger and one catalogue row per model.
 * Runtime: node
 * Governing contract: ADR 0091 (amendment of 2026-12-07: a service's own readiness checks); ADR 0184 (amendment of
 *                     9 Dec 2026, STA-3956: health that answers in time).
 */
import { Duration } from "@stackra/contracts";

/** How long the migrations check may take. */
export const MIGRATIONS_PROBE_TIMEOUT = Duration.seconds(5);
