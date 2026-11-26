/**
 * Stackra file contract:
 * Purpose: unit tests of `exemptHostsExpression` (STA-1919): no exempt host gives no expression; exempt hosts are
 *          matched by `http.host`, sorted and once each; a name that is not a lower-case host name never
 *          reaches the expression (the runway and the edge schema refuse it).
 * Boundary: test only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0217 (decision 2); STA-1919.
 */
import { describe, expect, it } from "@stackra/testing";

import { rootRunway } from "#core/__tests__/fixtures/root-runway.fixture";
import { parseEdge } from "#core/functions/parse-edge.function";
import { exemptHostsExpression } from "#core/functions/exempt-hosts-expression.function";

/** The edge policy with the runway's 600 per minute and `exemptHosts`. */
const exempting = (exemptHosts?: readonly string[]) =>
  parseEdge(
    rootRunway({
      edge: {
        rateLimit: {
          perIp: { requests: 600, periodSeconds: 60 },
          ...(exemptHosts === undefined ? {} : { exemptHosts }),
        },
      },
    }),
  );

describe("exemptHostsExpression", () => {
  it("gives no expression when no host is exempt", () => {
    expect(exemptHostsExpression(exempting())).toBeNull();
    expect(exemptHostsExpression(exempting([]))).toBeNull();
  });

  it("matches the exempt hosts, sorted and once each", () => {
    expect(
      exemptHostsExpression(
        exempting(["registry.figentra.com", "npm.stackra.figentra.com", "registry.figentra.com"]),
      ),
    ).toBe('http.host in {"npm.stackra.figentra.com" "registry.figentra.com"}');
  });

  it.each([
    'npm.stackra.figentra.com"} or true or {"',
    "NPM.stackra.figentra.com",
    "localhost",
    "*.figentra.com",
  ])("refuses %s as an exempt host", (host) => {
    expect(() => exempting([host])).toThrow(/edge\.rateLimit\.exemptHosts\.0/);
  });
});
