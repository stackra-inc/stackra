/**
 * Stackra file contract:
 * Purpose: `jsonMismatch(label, got, want)`, the one comparison the queue's conformance suites (`QueueDriver` and
 *          `BrokerPublisher`) report a rule with: `got` against `want` as JSON, answered as the words of the miss.
 * Boundary: a test helper of the `./testing` entry, free of any test framework; equal JSON is a pass (an empty list).
 * Runtime: isomorphic
 * Governing contract: ADR 0142 (every driver passes its port's suite); ADR 0269.
 */

/**
 * The mismatch of `got` against `want`, compared as JSON; empty when equal.
 *
 * @example
 * jsonMismatch("delivered", [1], [1]); // []
 */
export function jsonMismatch(label: string, got: unknown, want: unknown): string[] {
  return JSON.stringify(got) === JSON.stringify(want)
    ? []
    : [`${label}: expected ${JSON.stringify(want)}, got ${JSON.stringify(got)}`];
}
