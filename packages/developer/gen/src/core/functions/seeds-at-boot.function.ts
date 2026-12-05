/**
 * Stackra file contract:
 * Purpose: `seedsAtBoot(ir)`, whether a service's boot seeds its modules under `stackra dev` (V7): a service that
 *          connects a database, runs `@stackra/app` (the boot reads the running environment from its server entry) and
 *          has at least one seeder, its own or a hosted package's. `emitBoot` writes the seeding step and `emitSeeders`
 *          writes `#stackra/seeders` on the same answer, so the step never imports a list gen did not write.
 * Boundary: pure; decides only whether the code is written. Whether it runs is the environment's: the emitted step
 *           and `runDevSeeders` both run it only in `dev`.
 * Runtime: isomorphic
 * Governing contract: ADR 0190 (profiles); the loop 1 amendment of 2026-12-04 (A7, V7: seeds at boot in `dev` only).
 */
import { seedListOf } from "#core/functions/seed-list-of.function";
import { usesDatabase } from "#core/functions/uses-database.function";
import type { MemberIR } from "#core/types/member-ir.type";

/**
 * Whether the boot of `ir` seeds under `stackra dev`.
 *
 * @example
 * seedsAtBoot(serviceWithSeedersIr); // true
 */
export function seedsAtBoot(ir: MemberIR): boolean {
  const app =
    (ir.packages ?? []).includes("@stackra/app") ||
    ir.dependencies.some((dependency) => dependency.package === "@stackra/app");
  return usesDatabase(ir) && app && seedListOf(ir, []).rows.length > 0;
}
