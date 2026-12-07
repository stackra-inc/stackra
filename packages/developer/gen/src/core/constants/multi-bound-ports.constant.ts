/**
 * Stackra file contract:
 * Purpose: `MULTI_BOUND_PORTS`, the ports a service's own drivers contribute to instead of competing for: every
 *          member driver of one is bound as a contribution (ADR 0457), so the runtime's `getAll(Port)` lists each of
 *          them, rather than being one candidate of a driver table that config narrows to a single driver.
 *          `HealthIndicator` is the one such port today: `/readyz` (`createApp`'s `readinessOf`) runs every bound
 *          indicator, so a service's own checks (the reference health service's `migrations` and `pipeline`, the
 *          observability guide's `support_mailbox`) join the probe gen writes instead of serving `/readyz` themselves,
 *          which the probe routes refuse (`probe_path_taken`).
 * Boundary: a constant, read by `emitWiring` for a service's own drivers only. A package's own drivers of these ports
 *           stay candidates of its driver table (its own tests pick them), and a service binds a package's indicator
 *           through `SERVER_CONTRIBUTIONS`, never through this list.
 * Runtime: isomorphic
 * Governing contract: ADR 0457 (multi-binding); ADR 0091 (amendment of 2026-12-05: the probe routes, rule 5); ADR 0190
 *                     (health); STA-2877.
 */
import type { ClassRef } from "#core/types/class-ref.type";

/** The ports whose member drivers are contributions, by class and declaring package. */
export const MULTI_BOUND_PORTS: readonly ClassRef[] = Object.freeze([
  { name: "HealthIndicator", from: "@stackra/contracts" },
]);
