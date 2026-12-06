/**
 * Stackra file contract:
 * Purpose: `runDatabaseConformance(make, options?)`, the shared `Database` conformance suite of @stackra/database: every driver of the
 *          port runs it, on the engine target and on the Workers target (ADR 0542 conformance plan). The cases:
 *          - `database.commit`: work in `transaction` that resolves is committed; work that throws is rolled back.
 *          - `database.savepoint`: a nested `transaction` that throws rolls back only its own writes.
 *          - `database.scope-fail-closed`: outside `withScope` a row-level-secured table reads zero rows and refuses writes.
 *          - `database.scope-apart`: inside `withScope(A)` no row of scope B is read or written.
 *          - `database.settings-no-leak`: scope settings and timeouts of one transaction are not visible to the next transaction on the same pooled connection (transaction pooling, as Hyperdrive and pgbouncer do).
 *          - `database.timeouts`: a statement over the transaction's `timeout` is cancelled, set per transaction with `set local`, never per session.
 * Boundary: a test helper in the `./testing` entry, free of any test framework, so a driver package asserts every
 *           result's `mismatches` empty with its own runner: a memory driver in the unit tier, a Postgres driver over a
 *           disposable database in the integration tier, a Workers driver through Miniflare in the `worker` tier. An
 *           error a case throws is a miss of that case, never a crash of the run. `options.skip` names cases a driver
 *           documents it cannot meet (with the reason in its own file contract). The database must hold the suite's
 *           table (`databaseConformanceSql(role)`, run once by the owner); `options.role` is the NOBYPASSRLS role the
 *           cases' transactions take, and `options.around` the scope each case runs in (`hyperdriveInvocation` for the
 *           Workers driver). Each case writes rows tagged with a fresh random id, so runs never see each other's rows.
 * Runtime: isomorphic
 * Governing contract: ADR 0142 (every driver passes its port's suite); ADR 0542 (conformance plan); ADR 0269.
 */
import type { Database } from "#core/ports/database.port";
import { DATABASE_CONFORMANCE_CASES } from "#testing/constants/database-conformance-cases.constant";
import type { DatabaseConformanceOptions } from "#testing/types/database-conformance-options.type";
import type { DatabaseConformanceResult } from "#testing/types/database-conformance-result.type";

/**
 * Runs the suite on a connected driver over a migrated disposable database with the conformance table, as a NOBYPASSRLS role.
 *
 * @example
 * await owner.em().execute(databaseConformanceSql("stackra_conformance_app"));
 * const results = await runDatabaseConformance(async () => database, { role: "stackra_conformance_app" });
 * expect(results.flatMap((result) => result.mismatches)).toEqual([]);
 */
export async function runDatabaseConformance(
  make: () => Promise<Database>,
  options: DatabaseConformanceOptions = {},
): Promise<DatabaseConformanceResult[]> {
  const around = options.around ?? (<T>(work: () => Promise<T>) => work());
  const results: DatabaseConformanceResult[] = [];
  for (const conformance of DATABASE_CONFORMANCE_CASES) {
    if (options.skip?.includes(conformance.id) === true) continue;
    let mismatches: string[];
    try {
      mismatches = await around(async () =>
        conformance.run({
          database: await make(),
          role: options.role,
          // a fresh tag per case run keeps its rows apart from every other run's in the shared table
          tag: `${crypto.randomUUID()}:`,
        }),
      );
    } catch (error) {
      mismatches = [`threw: ${error instanceof Error ? error.message : String(error)}`];
    }
    results.push({ caseId: conformance.id, mismatches });
  }
  return results;
}
