/**
 * Stackra file contract:
 * Purpose: `runConformanceCases(cases, make, skip)`, the run loop the queue's conformance suites share: every case
 *          (less the ids in `skip`) on a fresh subject from `make`, each answering the rules it missed, an error a case
 *          throws counted as a miss of that case.
 * Boundary: a test helper of the `./testing` entry, free of any test framework; never throws for a miss, so one run
 *           reports every case. `runQueueConformance` and `runBrokerPublisherConformance` call it.
 * Runtime: isomorphic
 * Governing contract: ADR 0142 (every driver passes its port's suite); ADR 0269.
 */

/**
 * Each case's id and missed rules, in case order.
 *
 * @example
 * await runConformanceCases(CASES, () => new MemoryQueueDriver(), ["queue.unique"]);
 */
export async function runConformanceCases<Subject>(
  cases: readonly {
    readonly id: string;
    readonly run: (subject: Subject) => Promise<readonly string[]>;
  }[],
  make: () => Subject | Promise<Subject>,
  skip: readonly string[] = [],
): Promise<{ readonly caseId: string; readonly mismatches: readonly string[] }[]> {
  const results: { readonly caseId: string; readonly mismatches: readonly string[] }[] = [];
  for (const conformance of cases) {
    if (skip.includes(conformance.id)) continue;
    let mismatches: readonly string[];
    try {
      mismatches = await conformance.run(await make());
    } catch (error) {
      mismatches = [`threw: ${error instanceof Error ? error.message : String(error)}`];
    }
    results.push({ caseId: conformance.id, mismatches });
  }
  return results;
}
