/**
 * Stackra file contract:
 * Purpose: unit tests of the `--postgres` address (STA-3294, question 10): `parseDevPostgresUrl` answers the parts
 *          and the printable `server` (no user part), fills the default port and database, and refuses what the
 *          engine's external driver cannot take (not a URL, another scheme, no host, no user, parameters, a nested
 *          path), each refusal showing the address with its password redacted; `devPostgresOf` takes the flag before
 *          `STACKRA_DEV_POSTGRES_URL`, refuses a flag without a URL, and answers nothing in the default mode;
 *          `devPostgresEngineEnv` gives the four engine daemon settings. Passwords the URL parser misreads (digits then
 *          `?`, `/` or `#`, or a space) never print in a refusal (review M2), and a URL with two unencoded `@` is
 *          refused before any part of it reaches `server` (review N1).
 * Boundary: test only; pure functions, no process or network.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); STA-3294 (question 10; review M2); STA-3299 (redaction).
 */
import { describe, expect, it } from "@stackra/testing";

import { devPostgresEngineEnv } from "#node/dev-postgres/functions/dev-postgres-engine-env.function";
import { devPostgresOf } from "#node/dev-postgres/functions/dev-postgres-of.function";
import { parseDevPostgresUrl } from "#node/dev-postgres/functions/parse-dev-postgres-url.function";

/** A password that must never appear in any message. */
const SECRET = "never-printed-pw";

/**
 * The message `run` throws.
 *
 * @param run - a call expected to throw.
 * @returns the error's message.
 */
function messageOf(run: () => unknown): string {
  try {
    run();
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
  throw new Error("expected a refusal");
}

describe(parseDevPostgresUrl, () => {
  it("answers the parts and a server form with no user part", () => {
    expect(parseDevPostgresUrl(`postgresql://postgres:${SECRET}@127.0.0.1:55433/postgres`)).toEqual(
      {
        url: `postgresql://postgres:${SECRET}@127.0.0.1:55433/postgres`,
        host: "127.0.0.1",
        port: 55_433,
        user: "postgres",
        password: SECRET,
        database: "postgres",
        server: "postgresql://127.0.0.1:55433/postgres",
      },
    );
  });

  it("fills Postgres's default port and database, decodes the login, and allows no password", () => {
    const parsed = parseDevPostgresUrl("postgres://dev%40team@db.local");
    expect(parsed).toMatchObject({
      port: 5432,
      database: "postgres",
      user: "dev@team",
      password: "",
    });
    expect(parsed.server).toBe("postgresql://db.local:5432/postgres");
  });

  it("refuses what the engine cannot take, never printing the password", () => {
    for (const [text, why] of [
      [`not a url ${SECRET}`, "not a URL"],
      [`mysql://root:${SECRET}@127.0.0.1:3306/app`, "not a Postgres URL"],
      [`postgresql://:${SECRET}@127.0.0.1:5432/app`, "no user"],
      [`postgresql://app:${SECRET}@127.0.0.1:5432/app?sslmode=require`, "takes no parameters"],
      [`postgresql://app:${SECRET}@127.0.0.1:5432/app/extra`, "one database name only"],
    ] as const) {
      const message = messageOf(() => parseDevPostgresUrl(text));
      expect(message).toContain(why);
      expect(message).toContain("expected postgresql://<user>:<password>@<host>:<port>/<database>");
      expect(message).not.toContain(SECRET);
    }
  });

  it("never prints a password the URL parser misreads: ? / # and spaces (M2)", () => {
    // A password with a space parses (the parser encodes it), so only its refusals for another reason are checked.
    expect(
      parseDevPostgresUrl("postgresql://postgres:two words@127.0.0.1:5432/postgres").password,
    ).toBe("two words");
    for (const [password, schemes] of [
      ["2024?Spring", ["postgresql", "mysql"]],
      ["1234/abc", ["postgresql", "mysql"]],
      ["99#xq", ["postgresql", "mysql"]],
      ["two words", ["mysql"]],
    ] as const) {
      for (const scheme of schemes) {
        const message = messageOf(() =>
          parseDevPostgresUrl(`${scheme}://postgres:${password}@127.0.0.1:5432/postgres`),
        );
        expect(message).toContain("percent-encoded");
        for (const part of password.split(/[?/#\s]/)) expect(message).not.toContain(part);
      }
    }
  });

  it("refuses two unencoded @, so no part of the password reaches the printed server (N1)", () => {
    const message = messageOf(() =>
      parseDevPostgresUrl("postgresql://app@corp:2024/Spring@127.0.0.1"),
    );
    expect(message).toBe(
      "--postgres: more than one @: postgresql://***@127.0.0.1 (expected postgresql://<user>:<password>@<host>:<port>/<database>, with @ : / ? # and spaces in the password percent-encoded)",
    );
    for (const part of ["corp", "2024", "Spring"]) expect(message).not.toContain(part);
    // Encoded, the same login parses, and its server holds none of it.
    expect(parseDevPostgresUrl("postgresql://app%40corp:2024%2FSpring@127.0.0.1").server).toBe(
      "postgresql://127.0.0.1:5432/postgres",
    );
  });

  it("names the variable when the address came from it", () => {
    expect(messageOf(() => parseDevPostgresUrl("nope", "STACKRA_DEV_POSTGRES_URL"))).toMatch(
      /^STACKRA_DEV_POSTGRES_URL: not a URL/,
    );
  });
});

describe(devPostgresOf, () => {
  const flag = `postgresql://postgres:${SECRET}@127.0.0.1:55433/postgres`;
  const variable = "postgresql://other@127.0.0.1:5432/postgres";

  it("takes the flag before the variable, and the variable without the flag", () => {
    expect(devPostgresOf({ postgres: flag }, { STACKRA_DEV_POSTGRES_URL: variable })?.port).toBe(
      55_433,
    );
    expect(devPostgresOf({}, { STACKRA_DEV_POSTGRES_URL: variable })?.user).toBe("other");
  });

  it("answers nothing in the default mode, an empty variable included", () => {
    expect(devPostgresOf({}, {})).toBeUndefined();
    expect(devPostgresOf({}, { STACKRA_DEV_POSTGRES_URL: "" })).toBeUndefined();
  });

  it("refuses a flag without a URL", () => {
    expect(messageOf(() => devPostgresOf({ postgres: "" }, {}))).toContain(
      "--postgres needs a URL",
    );
  });
});

describe(devPostgresEngineEnv, () => {
  it("gives the engine daemon its four external Postgres settings", () => {
    expect(
      devPostgresEngineEnv(parseDevPostgresUrl(`postgresql://postgres:${SECRET}@[::1]:55433/root`)),
    ).toEqual({
      ENCORE_SQLDB_HOST: "[::1]:55433",
      ENCORE_SQLDB_USER: "postgres",
      ENCORE_SQLDB_PASSWORD: SECRET,
      ENCORE_SQLDB_DATABASE: "root",
    });
  });
});
