/**
 * Stackra file contract:
 * Purpose: tests of the `CaptchaVerifier` `DriverRegistry` entry (STA-3600): `DriverName<CaptchaVerifier>` is exactly
 *          the package's two driver names, a misspelt name is refused, and the hand-written names agree with the
 *          candidates gen derived into the committed manifest, so the stand-in and gen cannot drift apart.
 * Boundary: test only; the type checks run under `tsc` (expectTypeOf), the manifest check reads the committed
 *           `stackra.manifest.json` from the package root.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0294 (decisions 4 and 19); ADR 0263 (decision 9); STA-1805.
 */
import { readFileSync } from "node:fs";

import type { DriverName } from "@stackra/container";
import { describe, expect, expectTypeOf, it } from "@stackra/testing";

import type { CaptchaVerifierDriverName } from "#contracts/index";
import type { CaptchaVerifier } from "#contracts/ports/captcha-verifier.port";

/** The names the type above carries, written once so the manifest check compares against the same list. */
const NAMES: readonly CaptchaVerifierDriverName[] = ["memory", "turnstile"];

describe("DriverRegistry: platform.CaptchaVerifier", () => {
  it("narrows DriverName<CaptchaVerifier> to the package's drivers", () => {
    expectTypeOf<DriverName<CaptchaVerifier>>().toEqualTypeOf<"memory" | "turnstile">();
    expectTypeOf<CaptchaVerifierDriverName>().toEqualTypeOf<DriverName<CaptchaVerifier>>();
  });

  it("refuses a driver name the package does not ship", () => {
    // @ts-expect-error -- `recaptcha` is not a CaptchaVerifier driver of this package
    const wrong: DriverName<CaptchaVerifier> = "recaptcha";
    expect(wrong).toBe("recaptcha");
  });

  it("names exactly the candidates gen wrote into the manifest", () => {
    const manifest = JSON.parse(
      readFileSync(new URL("../../../../stackra.manifest.json", import.meta.url), "utf8"),
    ) as { drivers: readonly { key: string; candidates: readonly string[] }[] };
    const entry = manifest.drivers.find((driver) => driver.key === "platform.CaptchaVerifier");
    // Compared as sets: the manifest lists candidates in discovery order, the type has no order.
    expect(new Set(entry?.candidates)).toEqual(new Set(NAMES));
  });
});
