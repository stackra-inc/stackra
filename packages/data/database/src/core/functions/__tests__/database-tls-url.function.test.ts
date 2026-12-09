/**
 * Stackra file contract:
 * Purpose: unit tests of `databaseTlsUrl`: a developer machine keeps the string (adding only a configured CA); a
 *          deployment writes `sslmode=verify-full` over a missing, `prefer`, `require` or `verify-ca` mode, adds the
 *          configured CA unless the string names one, and refuses `disable`, `allow`, `no-verify` and a libpq-compat
 *          weaker mode without quoting the string; a string that is not a URL is refused without quoting it.
 * Boundary: test only; the URLs and the password in them are made up.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0544 (decision 7); STA-3977 (F8).
 */
import { StackraEnvironment } from "@stackra/config";
import { describe, expect, it } from "@stackra/testing";

import { databaseTlsUrl } from "#core/functions/database-tls-url.function";

/** A connection string with a password an error must never show. */
const BASE = "postgresql://app:s3cret@db.internal:5433/pay";

/** The `sslmode` and `sslrootcert` of a connection string. */
function tlsOf(url: string): { mode: string | null; rootCert: string | null } {
  const params = new URL(url).searchParams;
  return { mode: params.get("sslmode"), rootCert: params.get("sslrootcert") };
}

/** A deployed connect with a string that is not a URL. */
function notAUrl(): string {
  return databaseTlsUrl("app:s3cret@nowhere", undefined, StackraEnvironment.Production);
}

describe(databaseTlsUrl, () => {
  it("keeps a developer machine's string as given", () => {
    for (const environment of [StackraEnvironment.Dev, StackraEnvironment.Test, undefined])
      expect(databaseTlsUrl(`${BASE}?sslmode=disable`, { rootCert: "" }, environment)).toBe(
        `${BASE}?sslmode=disable`,
      );
    expect(databaseTlsUrl(BASE, undefined, undefined)).toBe(BASE);
  });

  it("adds a configured CA on a developer machine too", () => {
    expect(
      tlsOf(databaseTlsUrl(BASE, { rootCert: "/etc/pki/ca.crt" }, StackraEnvironment.Dev)),
    ).toEqual({
      mode: null,
      rootCert: "/etc/pki/ca.crt",
    });
  });

  it.each([null, "prefer", "require", "verify-ca", "verify-full"])(
    "writes verify-full over sslmode %j in a deployment",
    (mode) => {
      const url = mode === null ? BASE : `${BASE}?sslmode=${mode}`;
      for (const environment of [
        StackraEnvironment.Preview,
        StackraEnvironment.Staging,
        StackraEnvironment.Production,
      ])
        expect(tlsOf(databaseTlsUrl(url, undefined, environment)).mode).toBe("verify-full");
    },
  );

  it("adds the configured CA in a deployment unless the string names one", () => {
    const tls = { rootCert: "/etc/pki/ca.crt" };
    expect(tlsOf(databaseTlsUrl(BASE, tls, StackraEnvironment.Production))).toEqual({
      mode: "verify-full",
      rootCert: "/etc/pki/ca.crt",
    });
    expect(
      tlsOf(
        databaseTlsUrl(`${BASE}?sslrootcert=%2Fopt%2Fca.pem`, tls, StackraEnvironment.Production),
      ),
    ).toEqual({ mode: "verify-full", rootCert: "/opt/ca.pem" });
  });

  it.each([
    "sslmode=disable",
    "sslmode=allow",
    "sslmode=no-verify",
    "sslmode=require&uselibpqcompat=true",
  ])("refuses %s in a deployment without quoting the string", (query) => {
    const run = () => databaseTlsUrl(`${BASE}?${query}`, undefined, StackraEnvironment.Production);
    expect(run).toThrow(/does not verify the server, so production refuses it/);
    expect(run).not.toThrow(/s3cret/);
  });

  it("keeps verify-full with libpq compatibility in a deployment", () => {
    const url = databaseTlsUrl(
      `${BASE}?sslmode=verify-full&uselibpqcompat=true`,
      undefined,
      StackraEnvironment.Staging,
    );
    expect(tlsOf(url).mode).toBe("verify-full");
  });

  it("refuses a string that is not a URL without quoting it", () => {
    expect(notAUrl).toThrow(/is not a URL/);
    expect(notAUrl).not.toThrow(/s3cret/);
  });
});
