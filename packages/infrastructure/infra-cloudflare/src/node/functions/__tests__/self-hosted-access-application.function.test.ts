/**
 * Stackra file contract:
 * Purpose: unit tests of `selfHostedAccessApplication`: one self-hosted application whose domain is the first URI,
 *          with every URI a public destination, sign-in only through the given identity provider, and the session
 *          duration and policies the caller passed.
 * Boundary: test only; Pulumi under mocks, so no provider or cloud call.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0290 (decisions 2 and 6).
 */
import { beforeEach, describe, expect, it } from "@stackra/testing";

import {
  inputsByName,
  mockPulumi,
  settled,
  type DeclaredResource,
} from "#node/functions/__tests__/fixtures/pulumi-mocks.fixture";
import { selfHostedAccessApplication } from "#node/functions/self-hosted-access-application.function";

let declared: DeclaredResource[];

beforeEach(async () => {
  declared = await mockPulumi();
});

describe("selfHostedAccessApplication", () => {
  it("guards every URI behind the identity provider with the caller's policies", async () => {
    await settled(
      selfHostedAccessApplication({
        resourceName: "access-dev",
        accountId: "acc-1",
        name: "figentra dev",
        uris: ["*.dev.example", "ops.dev.example"],
        identityProviderId: "idp-1",
        sessionDuration: "12h",
        policies: [{ id: "policy-1", precedence: 1 }],
      }),
    );

    expect(
      inputsByName(
        declared,
        "cloudflare:index/zeroTrustAccessApplication:ZeroTrustAccessApplication",
      ),
    ).toMatchObject({
      "access-dev": {
        accountId: "acc-1",
        name: "figentra dev",
        type: "self_hosted",
        domain: "*.dev.example",
        destinations: [
          { type: "public", uri: "*.dev.example" },
          { type: "public", uri: "ops.dev.example" },
        ],
        allowedIdps: ["idp-1"],
        autoRedirectToIdentity: true,
        sessionDuration: "12h",
        policies: [{ id: "policy-1", precedence: 1 }],
      },
    });
  });
});
