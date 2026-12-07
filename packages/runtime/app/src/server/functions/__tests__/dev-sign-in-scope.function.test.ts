/**
 * Stackra file contract:
 * Purpose: unit tests of `devSignInScope` (STA-2829): no scope without a bound `BearerConfig` or without dev keys, and
 *          then the environment is not even read; the workspace's dev scope under `stackra dev`
 *          (`STACKRA_ENVIRONMENT=dev` with the dev issuer's set naming it); none when the set names no scope; refused
 *          (`ConfigInvalidError`) in every deployed environment, so a deployment never adds the dev scope.
 * Boundary: test only; a minimal container stand-in and real ES256 public keys.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0206 (amendment of 2026-11-26: the dev issuer); ADR 0296 (amendment 2026-11-26);
 *                     STA-2829.
 */
import { ConfigInvalidError } from "@stackra/config";
import type { Container } from "@stackra/container";
import { afterEach, beforeEach, describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { BearerConfig } from "#config/bearer.config";
import { createDevIssuerKey } from "#core/functions/create-dev-issuer-key.function";
import { devSignInScope } from "#server/functions/dev-sign-in-scope.function";

const key = await createDevIssuerKey();
const SCOPE = "scp_01j9z3k4m5n6p7q8r9s0t1v2w3";

/** A container binding a bearer configuration with `devKeys`, or none. */
function containerWith(devKeys?: string): Container {
  const config = Object.assign(Object.create(BearerConfig.prototype) as BearerConfig, { devKeys });
  return {
    has: (token: unknown) => devKeys !== undefined && token === BearerConfig,
    get: () => config,
  } as unknown as Container;
}

/** The dev set `stackra dev` hands a service, naming `scope` when given. */
const devSet = (scope?: string): string =>
  JSON.stringify({
    keys: [key.publicKey],
    ...(scope === undefined ? {} : { stackra_dev_scope: scope }),
  });

describe(devSignInScope, () => {
  beforeEach(() => {
    vi.stubEnv("STACKRA_ENVIRONMENT", undefined);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("answers no scope without a bearer configuration or dev keys, without reading the environment", () => {
    // a misspelt environment would throw if it were read
    vi.stubEnv("STACKRA_ENVIRONMENT", "prod");
    expect(devSignInScope(containerWith())).toBeUndefined();
    expect(devSignInScope(containerWith(""))).toBeUndefined();
  });

  it("answers the dev scope under stackra dev, and none when the set names none", () => {
    vi.stubEnv("STACKRA_ENVIRONMENT", "dev");
    expect(devSignInScope(containerWith(devSet(SCOPE)))).toBe(SCOPE);
    expect(devSignInScope(containerWith(devSet()))).toBeUndefined();
  });

  it("refuses in every deployed environment", () => {
    for (const environment of ["test", "preview", "staging", "production"]) {
      vi.stubEnv("STACKRA_ENVIRONMENT", environment);
      expect(() => devSignInScope(containerWith(devSet(SCOPE)))).toThrow(ConfigInvalidError);
    }
  });
});
