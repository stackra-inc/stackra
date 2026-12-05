/**
 * Stackra file contract:
 * Purpose: unit tests of `redactDatabaseUrl`: the password in a URL's user part and in a password query parameter
 *          is replaced by `***`, the rest of the address is kept, an address with no password prints as it was given,
 *          and an address the URL parser refuses (a libpq `key=value` string) is redacted by pattern.
 * Boundary: test only; pure strings, no database.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); STA-3299 (the line never prints the password).
 */
import { describe, expect, it } from "@stackra/testing";

import { redactDatabaseUrl } from "#node/functions/redact-database-url.function";

describe(redactDatabaseUrl, () => {
  it("hides the password in the user part and keeps user, host, port and database", () => {
    const shown = redactDatabaseUrl("postgres://app:s3cret-pw@127.0.0.1:5432/shop");
    expect(shown).toBe("postgres://app:***@127.0.0.1:5432/shop");
    expect(shown).not.toContain("s3cret-pw");
  });

  it("hides a password query parameter and keeps the others", () => {
    const shown = redactDatabaseUrl(
      "postgresql://shop@127.0.0.1:9500/shop?sslmode=disable&password=hunter2",
    );
    expect(shown).not.toContain("hunter2");
    expect(shown).toContain("password=***");
    expect(shown).toContain("sslmode=disable");
  });

  it("prints an address with no password exactly as given", () => {
    expect(redactDatabaseUrl("postgres://127.0.0.1:5432/shop")).toBe(
      "postgres://127.0.0.1:5432/shop",
    );
  });

  it("redacts by pattern what the URL parser refuses", () => {
    const shown = redactDatabaseUrl("host=127.0.0.1 user=app password=s3cret dbname=shop");
    expect(shown).toBe("host=127.0.0.1 user=app password=*** dbname=shop");
  });
});
