/**
 * Stackra file contract:
 * Purpose: `fakeEgressRuntime(addresses, connect)`, an egress runtime for tests: a resolver that answers from a table
 *          (`"*"` answers any name the table does not list; a name with no entry does not resolve) and a `connect`
 *          that hands the request to the global `fetch` a test stubbed, so no test reaches DNS or a real host.
 * Boundary: test support only, in the `./testing` entry; `connect` can be replaced to see the address the guard
 *           pinned. Nothing here is used by the `.` entry.
 * Runtime: isomorphic
 * Governing contract: ADR 0546 (decision 5); ADR 0269 (testing entries).
 */
import type { EgressAddress, EgressRuntime } from "#core/index";

/**
 * A runtime that resolves from `addresses` and connects through the global `fetch`.
 *
 * @example
 * setEgressRuntime(fakeEgressRuntime({ "rebind.example": ["10.0.0.1"], "*": ["93.184.215.14"] }));
 */
export function fakeEgressRuntime(
  addresses: Readonly<Record<string, readonly string[]>>,
  connect: EgressRuntime["connect"] = (request) => globalThis.fetch(request),
): EgressRuntime {
  return {
    name: "fake",
    resolve: (host) => {
      const answer = addresses[host] ?? addresses["*"];
      if (answer === undefined) return Promise.reject(new Error(`ENOTFOUND ${host}`));
      return Promise.resolve(
        answer.map((address): EgressAddress => ({
          address,
          family: address.includes(":") ? 6 : 4,
        })),
      );
    },
    connect,
  };
}
