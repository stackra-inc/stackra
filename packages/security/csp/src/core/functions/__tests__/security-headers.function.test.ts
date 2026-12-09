/**
 * Stackra file contract:
 * Purpose: unit tests of `securityHeaders`: the defaults turn HSTS, nosniff, the strict referrer policy, every baseline
 *          feature off, the opener policy and the frame refusal on; a host's allowances and HSTS choices print as
 *          configured; preload needs subdomains and a year; a loosening allowance throws; the cross-origin resource
 *          policy defaults to same-site and the reporting endpoint prints only when set (STA-3979).
 * Boundary: test only; builds the configuration through @stackra/config's `buildConfig`, as `createApp` does.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0269 (tests import @stackra/testing); ADR 0237; owner round 3 #34.
 */
import { buildConfig } from "@stackra/config";
import { describe, expect, it } from "@stackra/testing";

import { CspConfig } from "#config/csp.config";
import { securityHeaders } from "#core/functions/security-headers.function";

describe("securityHeaders", () => {
  it("turns every header on by default", () => {
    expect(securityHeaders(buildConfig(CspConfig))).toEqual({
      "Strict-Transport-Security": "max-age=63072000; includeSubDomains",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "strict-origin-when-cross-origin",
      "Permissions-Policy":
        "camera=(), microphone=(), geolocation=(), payment=(), usb=(), serial=(), hid=(), bluetooth=(), display-capture=()",
      "Cross-Origin-Opener-Policy": "same-origin",
      "Cross-Origin-Resource-Policy": "same-site",
      "X-Frame-Options": "DENY",
    });
  });

  it("prints the resource policy a host chooses, and the reporting endpoint only when one is set (STA-3979)", () => {
    const widened = buildConfig(CspConfig, {
      values: { crossOriginResourcePolicy: "cross-origin" },
    });
    expect(securityHeaders(widened)["Cross-Origin-Resource-Policy"]).toBe("cross-origin");
    expect(securityHeaders(buildConfig(CspConfig))).not.toHaveProperty("Reporting-Endpoints");
    const reporting = buildConfig(CspConfig, {
      values: { reportEndpoint: "https://csp.acme.example/r" },
    });
    expect(securityHeaders(reporting)["Reporting-Endpoints"]).toBe(
      'csp="https://csp.acme.example/r"',
    );
  });

  it("prints a host's allowances and HSTS choices", () => {
    const config = buildConfig(CspConfig, {
      values: {
        hstsMaxAgeSeconds: 31_536_000,
        hstsPreload: true,
        referrerPolicy: "no-referrer",
        permissionsAllow: { camera: ["self", "https://scan.acme.example/x", "self"] },
      },
    });
    const headers = securityHeaders(config);
    expect(headers["Strict-Transport-Security"]).toBe(
      "max-age=31536000; includeSubDomains; preload",
    );
    expect(headers["Referrer-Policy"]).toBe("no-referrer");
    expect(headers["Permissions-Policy"]).toContain('camera=(self "https://scan.acme.example")');
    expect(headers["Permissions-Policy"]).toContain("microphone=()");
  });

  it("leaves preload out without subdomains or a year of max-age", () => {
    const short = buildConfig(CspConfig, { values: { hstsMaxAgeSeconds: 600, hstsPreload: true } });
    expect(securityHeaders(short)["Strict-Transport-Security"]).toBe(
      "max-age=600; includeSubDomains",
    );
    const narrow = buildConfig(CspConfig, {
      values: { hstsIncludeSubDomains: false, hstsPreload: true },
    });
    expect(securityHeaders(narrow)["Strict-Transport-Security"]).toBe("max-age=63072000");
  });

  it("refuses an allowance that is not one host source", () => {
    const config = { ...buildConfig(CspConfig), permissionsAllow: { camera: ["a b"] } };
    expect(() => securityHeaders(config)).toThrow(TypeError);
  });

  it("drops X-Frame-Options only where a framer is allowed", () => {
    const config = buildConfig(CspConfig, {
      values: {
        frameAncestors: { "/preview": ["https://console.pay.example"], "/c/*": "request" },
      },
    });
    expect(securityHeaders(config, { path: "/preview" })).not.toHaveProperty("X-Frame-Options");
    expect(
      securityHeaders(config, { path: "/c/cs_01", frameAncestors: ["https://shop.example"] }),
    ).not.toHaveProperty("X-Frame-Options");
    expect(securityHeaders(config, { path: "/c/cs_unknown" })["X-Frame-Options"]).toBe("DENY");
    expect(securityHeaders(config, { path: "/settings" })["X-Frame-Options"]).toBe("DENY");
    expect(securityHeaders(config)["X-Frame-Options"]).toBe("DENY");
  });

  it("keeps X-Frame-Options on a framed path while the policy is report-only", () => {
    const config = buildConfig(CspConfig, {
      values: {
        reportOnly: true,
        frameAncestors: { "/preview": ["https://console.pay.example"], "/c/*": "request" },
      },
    });
    expect(securityHeaders(config, { path: "/preview" })["X-Frame-Options"]).toBe("DENY");
    expect(
      securityHeaders(config, { path: "/c/cs_01", frameAncestors: ["https://shop.example"] })[
        "X-Frame-Options"
      ],
    ).toBe("DENY");
    expect(() => securityHeaders(config, { path: "/c/cs_01", frameAncestors: ["*"] })).toThrow(
      TypeError,
    );
  });
});
