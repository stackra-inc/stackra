/**
 * Stackra file contract:
 * Purpose: `emitSeeders`, a service's seed list (`#stackra/seeders`, `.stackra/gen/seeders.ts`), which its boot imports
 *          in dev (the environment reader answering `dev`) to run every module's seeders at start (V7): it registers the factory pairs
 *          (`registerModelPartners`) and exports `seeders`, one `SeederEntry` per seeder, the hosted packages' first in
 *          dependency order, then the service's own in module-dependency order, printed by `seedListOf`, the helper the
 *          seed entry of `stackra db seed` shares, so both run the same list through the same runner.
 * Boundary: pure. Written only when `seedsAtBoot` answers yes, the same answer that writes the boot's seeding step. The
 *           boot imports this file dynamically and only in `dev`, so a deployed process never loads a seeder.
 * Runtime: isomorphic
 * Governing contract: ADR 0190 (profiles); ADR 0325 (decision 7); STA-1709; STA-2061; the loop 1 amendment of
 *                     2026-12-04 (A7, V7: module seeds run in-process at boot in `dev`).
 */
import { generatedHeader } from "#core/functions/generated-header.function";
import { importLines } from "#core/functions/import-lines.function";
import { seedListOf } from "#core/functions/seed-list-of.function";
import { seedsAtBoot } from "#core/functions/seeds-at-boot.function";
import type { MemberIR } from "#core/types/member-ir.type";

/**
 * The seed list of a service, or undefined when its boot does not seed.
 *
 * @param ir - the member read by discovery.
 * @example
 * emitSeeders(serviceIr); // '...export const seeders: readonly SeederEntry[] = [\n  { key: "shop.demo", ... },\n];...'
 */
export function emitSeeders(ir: MemberIR): string | undefined {
  if (!seedsAtBoot(ir)) return undefined;
  const { imports, pairLines, rows } = seedListOf(ir, [
    "registerModelPartners",
    "SeederEntry",
    "seeders",
  ]);
  // `registerModelPartners` joins any token the rows import from @stackra/database, in one import line.
  if (pairLines.length > 0)
    imports.set(
      "@stackra/database",
      (imports.get("@stackra/database") ?? new Map<string, boolean>()).set(
        "registerModelPartners",
        false,
      ),
    );
  imports.set(
    "@stackra/database/node",
    (imports.get("@stackra/database/node") ?? new Map<string, boolean>()).set("SeederEntry", true),
  );
  const header = generatedHeader({
    from: "the seeders and factories under src/ and the hosted packages' manifests",
    purpose: `the seed list of ${ir.package}: every seeder, in dependency order, for the boot in dev.`,
    boundary:
      "imported by the boot only when the environment reader answers dev, after the bus and workers connect and " +
      "before the relay starts; `runDevSeeders` runs the minimal " +
      "profile and skips what the seed ledger already holds. `stackra db seed` prints the same list into its entry.",
    runtime: "node",
  });
  return [
    header,
    ...importLines(imports),
    "",
    ...(pairLines.length > 0
      ? ["registerModelPartners([", ...pairLines.map((line) => `  ${line}`), "]);", ""]
      : []),
    "/** The seeders of this service and its hosted packages, in the order they run. */",
    "export const seeders: readonly SeederEntry[] = [",
    ...rows.map((row) => `  ${row}`),
    "];",
    "",
  ].join("\n");
}
