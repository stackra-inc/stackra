/**
 * Stackra file contract:
 * Purpose: unit tests of `refuseDeployedDevSignIn`: dev keys beside a public issuer fail with `ConfigInvalidError`
 *          naming the variable and never the keys; no keys, no issuer, or a loopback or reserved local issuer pass.
 * Boundary: test only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0206 (amendment of 2026-12-09); STA-3978.
 */
import { ConfigInvalidError } from "@stackra/config";
import { describe, expect, it } from "@stackra/testing";

import { refuseDeployedDevSignIn } from "#worker/functions/refuse-deployed-dev-sign-in.function";

const KEYS = '{"keys":[{"kty":"EC","crv":"P-256","x":"x","y":"y","kid":"dev-1"}]}';

describe("refuseDeployedDevSignIn", () => {
  it("refuses dev keys beside a public issuer, naming the variable only", () => {
    let thrown: unknown;
    try {
      refuseDeployedDevSignIn({ devKeys: KEYS, issuer: "https://id.acme.example" });
    } catch (error) {
      thrown = error;
    }
    expect(thrown).toBeInstanceOf(ConfigInvalidError);
    expect(JSON.stringify(thrown) + String((thrown as Error).message)).toContain(
      "STACKRA_DEV_ISSUER_KEYS",
    );
    expect(String((thrown as Error).message)).not.toContain("dev-1");
  });

  it("passes without keys, without an issuer, and beside a local issuer", () => {
    for (const config of [
      { devKeys: "", issuer: "https://id.acme.example" },
      { devKeys: KEYS, issuer: "" },
      { devKeys: KEYS, issuer: "http://localhost:8080" },
      { devKeys: KEYS, issuer: "http://127.0.0.1:8080" },
      { devKeys: KEYS, issuer: "https://zitadel.acme.test" },
    ])
      expect(() => refuseDeployedDevSignIn(config)).not.toThrow();
  });
});
