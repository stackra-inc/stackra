/**
 * Stackra file contract:
 * Purpose: unit tests of `redactDatabaseUrl`: a URL's whole user part and a password query parameter are replaced
 *          by `***`, the rest of the address is kept, an address with no password prints as it was given,
 *          and an address the URL parser refuses (a libpq `key=value` string, a password with a space or any special
 *          character) has its whole user part and each whole password value hidden (review L2).
 * Boundary: test only; pure strings, no database.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); STA-3299 (the line never prints the password).
 */
import { describe, expect, it } from "@stackra/testing";

import { redactDatabaseUrl } from "#node/functions/redact-database-url.function";

describe(redactDatabaseUrl, () => {
  it("hides the whole user part and keeps host, port and database", () => {
    const shown = redactDatabaseUrl("postgres://app:s3cret-pw@127.0.0.1:5432/shop");
    expect(shown).toBe("postgres://***@127.0.0.1:5432/shop");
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

  it("hides the whole user part whatever the password holds: spaces, @, :, /, ? and #", () => {
    // Distinct marker words, so a check never matches the scheme or host by chance.
    for (const secret of ["zqx vwy", "zqx@vwy kfj", "zqx:vwy/kfj?hgb#lmn"]) {
      const shown = redactDatabaseUrl(`postgres://app:${secret}@db.local:5432/shop`);
      expect(shown).toMatch(/^postgres:\/\/\*\*\*@/);
      for (const part of secret.split(/[\s@:/?#]/)) expect(shown).not.toContain(part);
      expect(shown).not.toContain("app");
    }
  });

  it("hides a password the URL parser misreads as a port, path, query or fragment (STA-3294 review M2)", () => {
    for (const secret of ["2024?Spring", "1234/abcz", "99#xqzw"]) {
      const shown = redactDatabaseUrl(`postgresql://postgres:${secret}@127.0.0.1/postgres`);
      expect(shown).toBe("postgresql://***@127.0.0.1/postgres");
    }
  });

  it("hides a quoted libpq password with spaces whole", () => {
    expect(redactDatabaseUrl("host=h password='pa ss word' dbname=shop")).toBe(
      "host=h password=*** dbname=shop",
    );
  });

  it("redacts by pattern what the URL parser refuses", () => {
    const shown = redactDatabaseUrl("host=127.0.0.1 user=app password=s3cret dbname=shop");
    expect(shown).toBe("host=127.0.0.1 user=app password=*** dbname=shop");
  });
});
