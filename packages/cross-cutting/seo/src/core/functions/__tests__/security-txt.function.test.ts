/**
 * Stackra file contract:
 * Purpose: unit tests of `securityTxt`: the RFC 9116 field order, the optional fields left out when empty, the
 *          comma-separated language line, the expiry without milliseconds, and the refusals: no contact, a line
 *          break, a contact with the wrong scheme, an http web URI, a bad language tag and an invalid date.
 * Boundary: test only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; RFC 9116.
 */
import { describe, expect, it } from "@stackra/testing";

import { securityTxt } from "#core/functions/security-txt.function";

/** A fixed expiry, so the text is exact. */
const expires = new Date("2027-06-01T00:00:00.000Z");

describe("securityTxt", () => {
  it("writes the required fields only when nothing else is set", () => {
    expect(securityTxt({ contact: ["mailto:security@acme.test"], expires })).toBe(
      "Contact: mailto:security@acme.test\nExpires: 2027-06-01T00:00:00Z\n",
    );
  });

  it("writes every field in the RFC order, contacts in the given order", () => {
    expect(
      securityTxt({
        contact: ["mailto:security@acme.test", "https://acme.test/report", "tel:+201000000000"],
        expires,
        encryption: ["https://acme.test/pgp.asc"],
        acknowledgments: ["https://acme.test/thanks"],
        policy: ["https://acme.test/disclosure"],
        hiring: ["https://acme.test/jobs"],
        preferredLanguages: ["en", "ar"],
        canonical: ["https://acme.test/.well-known/security.txt"],
      }),
    ).toBe(
      [
        "Contact: mailto:security@acme.test",
        "Contact: https://acme.test/report",
        "Contact: tel:+201000000000",
        "Expires: 2027-06-01T00:00:00Z",
        "Encryption: https://acme.test/pgp.asc",
        "Acknowledgments: https://acme.test/thanks",
        "Policy: https://acme.test/disclosure",
        "Hiring: https://acme.test/jobs",
        "Preferred-Languages: en, ar",
        "Canonical: https://acme.test/.well-known/security.txt",
        "",
      ].join("\n"),
    );
  });

  it("refuses a file with no contact", () => {
    expect(() => securityTxt({ contact: [], expires })).toThrow(TypeError);
  });

  it("refuses a value that would add a field", () => {
    expect(() =>
      securityTxt({ contact: ["mailto:a@acme.test\nPolicy: https://evil.test"], expires }),
    ).toThrow(TypeError);
    expect(() =>
      securityTxt({ contact: ["mailto:a@acme.test"], expires, policy: ["https://a.test/\r"] }),
    ).toThrow(TypeError);
  });

  it("refuses a contact or web URI with the wrong scheme", () => {
    expect(() => securityTxt({ contact: ["http://acme.test/report"], expires })).toThrow(TypeError);
    expect(() => securityTxt({ contact: ["security@acme.test"], expires })).toThrow(TypeError);
    expect(() =>
      securityTxt({ contact: ["mailto:a@acme.test"], expires, encryption: ["http://a.test/k"] }),
    ).toThrow(TypeError);
  });

  it("refuses a bad language tag and an invalid date", () => {
    expect(() =>
      securityTxt({ contact: ["mailto:a@acme.test"], expires, preferredLanguages: ["en ar"] }),
    ).toThrow(TypeError);
    expect(() =>
      securityTxt({ contact: ["mailto:a@acme.test"], expires: new Date("not a date") }),
    ).toThrow(TypeError);
  });
});
