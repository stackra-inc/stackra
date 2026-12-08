/**
 * Stackra file contract:
 * Purpose: unit tests of `securityTxtResponse`: the 200 at the well-known path with RFC 9116's content type, the
 *          rolling expiry at midnight UTC, the https-only canonical line, the 301 from the legacy path, and `null`
 *          for another path or a site with no contact.
 * Boundary: test only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; RFC 9116 (section 3).
 */
import { describe, expect, it } from "@stackra/testing";

import { SECURITY_TXT_PATH } from "#core/constants/security-txt-path.constant";
import { SeoConfig$ } from "#core/constants/seo-config-schema.constant";
import { securityTxtResponse } from "#core/functions/security-txt-response.function";

/** The shipped defaults with one contact and two languages. */
const options = {
  ...SeoConfig$.parse({}).securityTxt,
  contact: ["mailto:security@acme.test"],
  preferredLanguages: ["en", "ar"],
};

/** A fixed clock in the middle of a day. */
const now = new Date("2026-12-08T15:30:00.000Z");

describe("securityTxtResponse", () => {
  it("serves the file at the well-known path", async () => {
    const answer = securityTxtResponse(`https://acme.test${SECURITY_TXT_PATH}`, options, now);
    expect(answer?.status).toBe(200);
    expect(answer?.headers.get("Content-Type")).toBe("text/plain; charset=utf-8");
    expect(await answer?.text()).toBe(
      "Contact: mailto:security@acme.test\n" +
        "Expires: 2027-06-06T00:00:00Z\n" +
        "Preferred-Languages: en, ar\n" +
        "Canonical: https://acme.test/.well-known/security.txt\n",
    );
  });

  it("writes no canonical line on a plain http host", async () => {
    const answer = securityTxtResponse(`http://localhost:5173${SECURITY_TXT_PATH}`, options, now);
    expect(await answer?.text()).not.toContain("Canonical:");
  });

  it("redirects the legacy path to the well-known one", () => {
    const answer = securityTxtResponse("https://acme.test/security.txt", options, now);
    expect(answer?.status).toBe(301);
    expect(answer?.headers.get("Location")).toBe("https://acme.test/.well-known/security.txt");
  });

  it("answers null for another path", () => {
    expect(securityTxtResponse("https://acme.test/robots.txt", options, now)).toBeNull();
  });

  it("serves nothing when the site names no contact", () => {
    const none = SeoConfig$.parse({}).securityTxt;
    expect(securityTxtResponse(`https://acme.test${SECURITY_TXT_PATH}`, none, now)).toBeNull();
    expect(securityTxtResponse("https://acme.test/security.txt", none, now)).toBeNull();
  });

  it("uses the current time when no clock is given", async () => {
    const answer = securityTxtResponse(`https://acme.test${SECURITY_TXT_PATH}`, options);
    expect(await answer?.text()).toMatch(/^Expires: \d{4}-\d{2}-\d{2}T00:00:00Z$/m);
  });
});
