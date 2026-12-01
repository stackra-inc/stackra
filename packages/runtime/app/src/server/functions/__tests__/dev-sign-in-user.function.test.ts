/**
 * Stackra file contract:
 * Purpose: unit tests of `devSignInUser`: no user without a bound `BearerConfig` or without dev keys, and then the
 *          environment is not even read; the seeded dev user under `stackra dev` (`STACKRA_ENVIRONMENT=dev` with the dev
 *          issuer's set naming it); none when the set names no user; refused (`ConfigInvalidError`) in every deployed
 *          environment, whether the variable names it or only the platform reports it, and for `dev` on a deployed
 *          platform, so a deployment never seeds a dev role (STA-2810).
 * Boundary: test only; a minimal container stand-in and real ES256 public keys.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0206 (amendment of 2026-11-26: the dev issuer); ADR 0296 (amendment 2026-11-26);
 *                     STA-2810.
 */
import { ConfigInvalidError } from "@stackra/config";
import type { Container } from "@stackra/container";
import { afterEach, beforeEach, describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { BearerConfig } from "#config/bearer.config";
import { createDevIssuerKey } from "#core/functions/create-dev-issuer-key.function";
import { PLATFORM_ENVIRONMENT_HOST } from "#server/constants/platform-environment-host.constant";
import { devSignInUser } from "#server/functions/dev-sign-in-user.function";

const key = await createDevIssuerKey();
const USER = "usr_01j9z3k4m5n6p7q8r9s0t1v2w3";

/** A container binding a bearer configuration with `devKeys`, or none. */
function containerWith(devKeys?: string): Container {
  const config = Object.assign(Object.create(BearerConfig.prototype) as BearerConfig, { devKeys });
  return {
    has: (token: unknown) => devKeys !== undefined && token === BearerConfig,
    get: () => config,
  } as unknown as Container;
}

/** The dev set `stackra dev` hands a service, naming `user` when given. */
const devSet = (user?: string): string =>
  JSON.stringify({
    keys: [key.publicKey],
    ...(user === undefined ? {} : { stackra_dev_user: user }),
  });

describe(devSignInUser, () => {
  beforeEach(() => {
    vi.stubEnv("STACKRA_ENVIRONMENT", undefined);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    PLATFORM_ENVIRONMENT_HOST.current = undefined;
  });

  it("answers no user without a bearer configuration or dev keys, without reading the environment", () => {
    // a misspelt environment would throw if it were read
    vi.stubEnv("STACKRA_ENVIRONMENT", "prod");
    expect(devSignInUser(containerWith())).toBeUndefined();
    expect(devSignInUser(containerWith(""))).toBeUndefined();
  });

  it("answers the seeded dev user under stackra dev, and none when the set names none", () => {
    vi.stubEnv("STACKRA_ENVIRONMENT", "dev");
    expect(devSignInUser(containerWith(devSet(USER)))).toBe(USER);
    expect(devSignInUser(containerWith(devSet()))).toBeUndefined();
  });

  it("refuses in every deployed environment, named by the variable or reported by the platform", () => {
    for (const environment of ["test", "preview", "staging", "production"]) {
      vi.stubEnv("STACKRA_ENVIRONMENT", environment);
      expect(() => devSignInUser(containerWith(devSet(USER)))).toThrow(ConfigInvalidError);
    }
    vi.stubEnv("STACKRA_ENVIRONMENT", undefined);
    PLATFORM_ENVIRONMENT_HOST.current = { name: "acme-prod", type: "production", cloud: "aws" };
    expect(() => devSignInUser(containerWith(devSet(USER)))).toThrow(ConfigInvalidError);
    // dev on a deployed platform is the reader's refusal, never a dev user
    vi.stubEnv("STACKRA_ENVIRONMENT", "dev");
    expect(() => devSignInUser(containerWith(devSet(USER)))).toThrow(ConfigInvalidError);
  });
});
