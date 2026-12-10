/**
 * Stackra file contract:
 * Purpose: unit tests of `IDENTITY_BOOTSTRAP_SETTINGS`' claims target (STA-4010): its name, timeout and function
 *          executions equal `@stackra/identity`'s `ZITADEL_CLAIMS_ACTION`, the shape `installClaimsAction` sends, so
 *          `runway identity apply` and the runtime install make the same target and never fight over it; and the
 *          claims key's default vault name is the one the identity service reads (`ZITADEL_CLAIMS_SIGNING_KEY`).
 * Boundary: test only. Runway does not depend on `@stackra/identity`, so the test loads that package's constant file
 *           by its path in the repository (it imports nothing, by its own contract), through a dynamic import that
 *           the type checker does not follow.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0206 (amendment of 2026-12-09); STA-4010.
 */
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "@stackra/testing";

import { IDENTITY_BOOTSTRAP_SETTINGS } from "#core/constants/identity-bootstrap-settings.constant";
import { IdentityTargetKind } from "#core/enums/identity-target-kind.enum";

/** `@stackra/identity`'s claims-target constant, by its path in the repository. */
const RUNTIME = fileURLToPath(
  new URL(
    "../../../../../../security/identity/src/core/constants/zitadel-claims-action.constant.ts",
    import.meta.url,
  ),
);

describe("IDENTITY_BOOTSTRAP_SETTINGS", () => {
  it("installs the claims target exactly as @stackra/identity's installClaimsAction does", async () => {
    const { ZITADEL_CLAIMS_ACTION: runtime } = (await import(RUNTIME)) as {
      readonly ZITADEL_CLAIMS_ACTION: {
        readonly target: string;
        readonly timeoutSeconds: number;
        readonly interruptOnError: boolean;
        readonly functions: readonly string[];
      };
    };

    expect({
      target: IDENTITY_BOOTSTRAP_SETTINGS.claimsTarget,
      timeoutSeconds: IDENTITY_BOOTSTRAP_SETTINGS.claimsTimeoutSeconds,
      functions: [...IDENTITY_BOOTSTRAP_SETTINGS.claimsFunctions],
    }).toEqual({
      target: runtime.target,
      timeoutSeconds: runtime.timeoutSeconds,
      functions: [...runtime.functions],
    });
    // The runtime's target is a call that fails the token; Runway's is `IdentityTargetKind.Call`, which the ZITADEL
    // driver renders as `restCall: { interruptOnError: true }` (pinned by that driver's test).
    expect(runtime.interruptOnError).toBe(true);
    expect(IdentityTargetKind.Call).toBe("call");
  });

  it("writes the claims key under the name the identity service reads", () => {
    expect(IDENTITY_BOOTSTRAP_SETTINGS.names.claimsKey).toBe("ZITADEL_CLAIMS_SIGNING_KEY");
  });
});
