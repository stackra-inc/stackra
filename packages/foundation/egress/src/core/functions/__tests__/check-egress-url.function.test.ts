/**
 * Stackra file contract:
 * Purpose: unit tests of `checkEgressUrl`: the URL text checks (parse, scheme, credentials, port), the floor by text
 *          (IP literals, local names, single labels, the deployment's extra entries), the deny- and allow-lists, and a
 *          trusted host that may sit on the floor but never on the deny-list.
 * Boundary: test only; pure function, no network.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0546 (decision 1).
 */
import { describe, expect, it } from "@stackra/testing";

import { checkEgressUrl } from "#core/functions/check-egress-url.function";

describe(checkEgressUrl, () => {
  it("allows a public https URL under the strict policy", () => {
    expect(checkEgressUrl("https://hooks.acme.example/in?x=1")).toBeUndefined();
    expect(checkEgressUrl(new URL("https://hooks.acme.example:8443/in"))).toBeUndefined();
  });

  it("refuses what the URL text says is unsafe", () => {
    expect(checkEgressUrl("not a url")).toEqual({ host: "", reason: "url" });
    expect(checkEgressUrl("http://hooks.acme.example/")?.reason).toBe("scheme");
    expect(checkEgressUrl("file:///etc/passwd")?.reason).toBe("scheme");
    expect(checkEgressUrl("https://user:secret@hooks.acme.example/")?.reason).toBe("credentials");
    expect(
      checkEgressUrl("https://hooks.acme.example:8443/", { defaultPortOnly: true })?.reason,
    ).toBe("port");
  });

  it("refuses the floor by text: private and metadata literals, local names and single labels", () => {
    for (const url of [
      "https://127.0.0.1/",
      "https://169.254.169.254/latest/meta-data/",
      "https://[::1]/",
      "https://[fd00:ec2::254]/",
      "https://2130706433/",
      "https://x.internal/",
      "https://metadata.google.internal/",
      "https://localhost/",
      "https://intranet/",
    ])
      expect(checkEgressUrl(url)?.reason, url).toBe("floor_host");
    expect(
      checkEgressUrl("https://control.stackra.example/", { floorHosts: ["*.stackra.example"] }),
    ).toEqual({
      host: "control.stackra.example",
      reason: "floor_host",
    });
  });

  it("applies the deny- and allow-lists", () => {
    expect(checkEgressUrl("https://evil.example/", { denyHosts: ["evil.example"] })?.reason).toBe(
      "denied",
    );
    expect(checkEgressUrl("https://a.example/", { allowHosts: ["*.push.example"] })?.reason).toBe(
      "not_allowed",
    );
    expect(
      checkEgressUrl("https://fcm.push.example/", { allowHosts: ["*.push.example"] }),
    ).toBeUndefined();
  });

  it("lets a trusted host sit on the floor, but never past the deny-list or the scheme", () => {
    const policy = { schemes: ["http:", "https:"] as const, trustedHosts: ["*.tools.internal"] };
    expect(checkEgressUrl("http://speech.tools.internal:8080/", policy)).toBeUndefined();
    expect(checkEgressUrl("http://other.internal/", policy)?.reason).toBe("floor_host");
    expect(
      checkEgressUrl("https://speech.tools.internal/", {
        ...policy,
        denyHosts: ["speech.tools.internal"],
      })?.reason,
    ).toBe("denied");
    expect(checkEgressUrl("ftp://speech.tools.internal/", policy)?.reason).toBe("scheme");
  });
});
