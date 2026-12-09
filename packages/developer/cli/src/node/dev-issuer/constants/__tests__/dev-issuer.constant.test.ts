/**
 * Stackra file contract:
 * Purpose: parity tests of the CLI's dev token signer (STA-3917): the CLI keeps its own copy of the dev issuer's facts
 *          (`DEV_ISSUER`), of the claim names (`DEV_TOKEN_CLAIMS`) and of `createDevIssuerKey` and `mintDevToken`, so
 *          it never installs `@stackra/app`. These tests hold the copy equal to the app's: the same facts, the same
 *          claim names as `@stackra/identity`'s `IDENTITY_CLAIMS`, the same header and payload for the same input, and
 *          a key made here that the app's own `mintDevToken` signs with.
 * Boundary: test only; `@stackra/app` and `@stackra/identity` are devDependencies of the CLI for these tests.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0206 (amendment of 2026-11-26: the dev issuer); STA-3917.
 */
import { DEV_ISSUER as APP_DEV_ISSUER, mintDevToken as appMintDevToken } from "@stackra/app";
import { Realm } from "@stackra/contracts";
import { IDENTITY_CLAIMS } from "@stackra/identity";
import { describe, expect, it } from "@stackra/testing";

import { DEV_ISSUER } from "#node/dev-issuer/constants/dev-issuer.constant";
import { DEV_TOKEN_CLAIMS } from "#node/dev-issuer/constants/dev-token-claims.constant";
import { createDevIssuerKey } from "#node/dev-issuer/functions/create-dev-issuer-key.function";
import { mintDevToken } from "#node/dev-issuer/functions/mint-dev-token.function";

/** The header and payload segments of a compact JWT (the signature is random for ECDSA). */
const signed = (token: string): string => token.split(".").slice(0, 2).join(".");

describe("the CLI's dev token signer", () => {
  it("holds the same dev issuer facts as @stackra/app", () => {
    expect(DEV_ISSUER).toEqual(APP_DEV_ISSUER);
  });

  it("names the same claims as @stackra/identity", () => {
    expect(DEV_TOKEN_CLAIMS).toEqual(IDENTITY_CLAIMS);
  });

  it("mints the same header and payload as @stackra/app for the same key and claims", async () => {
    const key = await createDevIssuerKey();
    const claims = {
      userId: "usr_01j9z3k4m5n6p7q8r9s0t1v2w3",
      realm: Realm.Staff,
      scopePath: "platform.dev",
      memberships: [
        {
          scopeId: "scp_01j9z3k4m5n6p7q8r9s0t1v2w6",
          path: "platform.dev",
          name: "platform.dev",
          roles: ["owner"],
        },
      ],
      permissions: ["note.create"],
      email: "dev@example.test",
      name: "Dev User",
      ttlSeconds: 600,
      now: new Date("2026-12-09T12:00:00Z"),
    };
    expect(signed(await mintDevToken(key.privateKey, claims))).toBe(
      signed(await appMintDevToken(key.privateKey, claims)),
    );
  });
});
