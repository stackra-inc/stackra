/**
 * Stackra file contract:
 * Purpose: unit tests of `checkComposeHosts` (STA-3273): a root with no Compose hosts, or hosts keyed by its own
 *          environments, passes; a host keyed by an environment the root does not declare is one issue at its path,
 *          naming the environments it could be.
 * Boundary: test only; plain root runway objects.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0296; STA-3273.
 */
import { describe, expect, it } from "@stackra/testing";

import { checkComposeHosts } from "#core/functions/check-compose-hosts.function";
import type { RootRunway } from "#core/types/root-runway.type";

const root = (value: Record<string, unknown>) => value as unknown as RootRunway;

const HOST = { address: "203.0.113.10", user: "deploy", hostKey: "ssh-ed25519 AAAA" };

describe("checkComposeHosts", () => {
  it("passes a root without hosts and hosts keyed by its environments", () => {
    expect(checkComposeHosts(root({ environments: { production: {} } }))).toEqual([]);
    expect(
      checkComposeHosts(
        root({
          environments: { production: {}, staging: {} },
          targets: { compose: { hosts: { production: HOST, staging: HOST } } },
        }),
      ),
    ).toEqual([]);
  });

  it("fails a host keyed by no environment of the root", () => {
    expect(
      checkComposeHosts(
        root({
          environments: { production: {}, staging: {} },
          targets: { compose: { hosts: { prod: HOST } } },
        }),
      ),
    ).toEqual([
      {
        path: "targets.compose.hosts.prod",
        message:
          "No environment prod in this runway: key each host by one of production, staging; an environment with no host runs on the Docker host the deploy runs on",
      },
    ]);
  });
});
