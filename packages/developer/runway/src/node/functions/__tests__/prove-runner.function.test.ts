/**
 * Stackra file contract:
 * Purpose: unit tests of `proveRunner`: with no runner claimed it is the GitHub job proof, whose refusal now names the
 *          runner route too; with `STACKRA_RUNNER` it proves a runner the root accepts, for the environments it is
 *          listed for, whose vault vouches for its pinned identity. An unknown runner, an environment the runner is
 *          not listed for (approved or touched), another identity and a machine without the credential are refused,
 *          and only after the listing checks is the vault asked.
 * Boundary: test only; the vault is the memory `RunnerIdentities` driver and the GitHub side gets no token pair, so no
 *           network call is made.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0523 (amendment of 2026-12-09); STA-2100; STA-3856.
 */
import { describe, expect, it } from "@stackra/testing";

import { RunwayUnresolvedError } from "#core/errors/runway-unresolved.error";
import { MemoryRunnerIdentitiesDriver } from "#node/drivers/memory-runner-identities.driver";
import { proveRunner } from "#node/functions/prove-runner.function";

/** The pinned id of the box's vault identity. */
const IDENTITY = "4f6c2a52-8a1e-4f43-9a55-0e6b7e1c2d3f";

/** A root's providers with the build box accepted for staging. */
const PROVIDERS = {
  github: { org: "figentra", repo: "os" },
  runners: {
    "build-box": {
      vault: "https://vault.figentra.com",
      identityId: IDENTITY,
      identityName: "tanel-build-runway",
      credentials: "/etc/stackra/runner/universal-auth.json",
      environments: ["staging"],
    },
  },
};

/** The memory vault, vouching for `identity` as the build box; `null` is a machine without the credential. */
function vault(identity: string | null = IDENTITY): MemoryRunnerIdentitiesDriver {
  const identities = new MemoryRunnerIdentitiesDriver();
  if (identity !== null) identities.identities.set("build-box", identity);
  return identities;
}

describe("proveRunner", () => {
  it("is the GitHub job proof when no runner is claimed, and names the runner route when it refuses", async () => {
    const identities = vault();
    const proof = proveRunner({ providers: PROVIDERS, env: {}, identities });
    await expect(proof).rejects.toThrow(RunwayUnresolvedError);
    await expect(proveRunner({ providers: PROVIDERS, env: {}, identities })).rejects.toThrow(
      /no GitHub OIDC token can be requested here.*providers\.runners, named by STACKRA_RUNNER/,
    );
    expect(identities.calls).toEqual([]);
  });

  it("proves the build box for an environment it is accepted for", async () => {
    const identities = vault();
    await expect(
      proveRunner({
        providers: PROVIDERS,
        touches: "staging",
        env: { STACKRA_RUNNER: "build-box" },
        identities,
      }),
    ).resolves.toEqual({
      via: "vault-identity",
      runner: "build-box",
      identityId: IDENTITY,
      environments: ["staging"],
    });
    await expect(
      proveRunner({
        providers: PROVIDERS,
        environment: "staging",
        env: { STACKRA_RUNNER: "build-box" },
        identities,
      }),
    ).resolves.toMatchObject({ runner: "build-box" });
    expect(identities.calls).toEqual(["build-box", "build-box"]);
  });

  it("refuses a runner runway.yaml does not list, before asking any vault", async () => {
    const identities = vault();
    await expect(
      proveRunner({ providers: PROVIDERS, env: { STACKRA_RUNNER: "laptop" }, identities }),
    ).rejects.toThrow(
      "STACKRA_RUNNER=laptop names no runner runway.yaml accepts (providers.runners lists build-box)",
    );
    await expect(
      proveRunner({
        providers: { github: PROVIDERS.github },
        env: { STACKRA_RUNNER: "build-box" },
        identities,
      }),
    ).rejects.toThrow("providers.runners lists none");
    expect(identities.calls).toEqual([]);
  });

  it("refuses an environment the runner is not accepted for, approved or touched", async () => {
    const identities = vault();
    const env = { STACKRA_RUNNER: "build-box" };
    await expect(
      proveRunner({ providers: PROVIDERS, environment: "production", env, identities }),
    ).rejects.toThrow("runner build-box is accepted for staging, not production");
    await expect(
      proveRunner({ providers: PROVIDERS, touches: "production", env, identities }),
    ).rejects.toThrow("not production");
    expect(identities.calls).toEqual([]);
  });

  it("refuses when the vault vouches for another identity, or not at all", async () => {
    const env = { STACKRA_RUNNER: "build-box" };
    await expect(
      proveRunner({
        providers: PROVIDERS,
        touches: "staging",
        env,
        identities: vault("0a0a0a0a-0000-4000-8000-000000000000"),
      }),
    ).rejects.toThrow(
      "the vault vouched for identity 0a0a0a0a-0000-4000-8000-000000000000, not tanel-build-runway",
    );
    await expect(
      proveRunner({ providers: PROVIDERS, touches: "staging", env, identities: vault(null) }),
    ).rejects.toThrow("this is not that runner");
  });
});
