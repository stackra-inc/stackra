/**
 * Stackra file contract:
 * Purpose: unit tests of how `stackra db` finds the database in the `--postgres` mode (STA-3294, question 10):
 *          `devPostgresDatabaseUrl` answers nothing without a live `--postgres` session of this member (a Docker-mode
 *          session included), builds the address from the `--postgres` URL in `STACKRA_DEV_POSTGRES_URL` with the
 *          database the engine made (`<database>-<local app id>-run`), and refuses, without the password, a missing
 *          variable, a variable naming another server, an unreadable engine registry (named as such, review L4) and
 *          a database the engine has not made yet;
 *          `devDatabaseAddress` puts it after the shell's variables and the facts file and before the engine, with
 *          one redacted line; `engineLocalAppId` reads the app's id from an engine registry and throws, naming the
 *          file, for one it cannot read.
 * Boundary: test only; the session, database name and app id are fakes, except the registry case, which writes a
 *           small SQLite file in a temporary folder and removes it after.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); STA-3294 (question 10); STA-3299.
 */
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";

import { describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { devPostgresDatabaseUrl } from "#node/dev-postgres/functions/dev-postgres-database-url.function";
import type { DevSession } from "#node/dev-session/types/dev-session.type";
import { engineLocalAppId } from "#node/engine/functions/engine-local-app-id.function";
import { devDatabaseAddress } from "#node/functions/dev-database-address.function";

/** The `--postgres` password, which no line may hold. */
const SECRET = "pg-pw";

/** The `--postgres` URL the developer gave. */
const URL_GIVEN = `postgresql://postgres:${SECRET}@127.0.0.1:55433/postgres`;

/** A live `--postgres` session of the member. */
const SESSION: DevSession = {
  version: 1,
  pid: 4242,
  cwd: "/repo/services/example",
  startedAt: "2026-12-05T03:30:38.841Z",
  gatewayPort: 4000,
  mode: "postgres",
  postgres: "postgresql://127.0.0.1:55433/postgres",
};

/** Inputs for that session with the URL in the shell and the database made by the engine. */
const made = (
  env: Readonly<Record<string, string | undefined>> = { STACKRA_DEV_POSTGRES_URL: URL_GIVEN },
) => ({
  env,
  session: () => SESSION,
  database: () => "example",
  appId: () => "es33w",
});

describe(devPostgresDatabaseUrl, () => {
  it("answers nothing without a live --postgres session of this member", () => {
    expect(devPostgresDatabaseUrl("/m", { ...made(), session: () => undefined })).toBeUndefined();
    const docker: DevSession = { ...SESSION, mode: "docker" };
    delete (docker as { postgres?: string }).postgres;
    expect(devPostgresDatabaseUrl("/m", { ...made(), session: () => docker })).toBeUndefined();
  });

  it("builds the address from the --postgres URL and the database the engine made", () => {
    expect(devPostgresDatabaseUrl("/m", made())).toEqual({
      url: `postgresql://postgres:${SECRET}@127.0.0.1:55433/example-es33w-run`,
    });
  });

  it("refuses a missing variable, another server and a database not made yet, never printing the password", () => {
    const missing = devPostgresDatabaseUrl("/m", made({}));
    expect(missing).toEqual({
      refusal:
        "db (dev): this member's stackra dev uses the Postgres at postgresql://127.0.0.1:55433/postgres; set STACKRA_DEV_POSTGRES_URL to the URL you gave `stackra dev --postgres`, or set DATABASE_URL",
    });
    const other = devPostgresDatabaseUrl(
      "/m",
      made({ STACKRA_DEV_POSTGRES_URL: `postgresql://postgres:${SECRET}@127.0.0.1:5432/postgres` }),
    );
    expect(other && "refusal" in other ? other.refusal : "").toContain(
      "names postgresql://127.0.0.1:5432/postgres, but this member's stackra dev uses postgresql://127.0.0.1:55433/postgres",
    );
    const unreadable = devPostgresDatabaseUrl("/m", {
      ...made(),
      appId: () => {
        throw new Error("cannot read the engine's app registry /h/encore.db: database is locked");
      },
    });
    expect(unreadable).toEqual({
      refusal: "db (dev): cannot read the engine's app registry /h/encore.db: database is locked",
    });
    const early = devPostgresDatabaseUrl("/m", { ...made(), appId: () => undefined });
    expect(early && "refusal" in early ? early.refusal : "").toContain(
      "has not made this member's database",
    );
    for (const answer of [missing, other, early])
      expect(JSON.stringify(answer)).not.toContain(SECRET);
  });
});

/** Sources with only the `--postgres` source answering `answer`. */
const sources = (answer: ReturnType<typeof devPostgresDatabaseUrl>) => ({
  env: {},
  facts: vi.fn(() => undefined),
  postgres: vi.fn(() => answer),
  engine: vi.fn(() => "postgresql://x:engine-pw@127.0.0.1:9500/example"),
});

describe("devDatabaseAddress in the --postgres mode", () => {
  it("uses the --postgres address before the engine, in one redacted line", () => {
    const given = sources({
      url: `postgresql://postgres:${SECRET}@127.0.0.1:55433/example-es33w-run`,
    });
    expect(devDatabaseAddress("dev", "/m", given)).toEqual({
      found: true,
      line: "db (dev): database from stackra dev --postgres: postgresql://***@127.0.0.1:55433/example-es33w-run",
      env: { DATABASE_URL: `postgresql://postgres:${SECRET}@127.0.0.1:55433/example-es33w-run` },
    });
    expect(given.engine).not.toHaveBeenCalled();
  });

  it("stops with the refusal line rather than asking the engine", () => {
    const refused = sources({ refusal: "db (dev): set STACKRA_DEV_POSTGRES_URL" });
    expect(devDatabaseAddress("dev", "/m", refused)).toEqual({
      found: false,
      line: "db (dev): set STACKRA_DEV_POSTGRES_URL",
    });
    expect(refused.engine).not.toHaveBeenCalled();
  });

  it("is passed the shell's variables, so the URL is read where the command runs", () => {
    const given = sources(undefined);
    devDatabaseAddress("dev", "/m", { ...given, env: { STACKRA_DEV_POSTGRES_URL: URL_GIVEN } });
    expect(given.postgres).toHaveBeenCalledWith("/m", {
      env: { STACKRA_DEV_POSTGRES_URL: URL_GIVEN },
    });
  });
});

describe(engineLocalAppId, () => {
  it("reads the app's local id from the engine registry in ENCORE_CONFIG_DIR", () => {
    const folder = mkdtempSync(join(tmpdir(), "stackra-engine-registry-"));
    try {
      const registry = new DatabaseSync(join(folder, "encore.db"));
      registry.exec(
        "CREATE TABLE app (root TEXT, local_id TEXT, platform_id TEXT, updated_at TEXT)",
      );
      registry
        .prepare("INSERT INTO app VALUES (?, ?, NULL, '2026-12-05')")
        .run("/repo/services/example", "es33w");
      registry.close();
      const env = { ENCORE_CONFIG_DIR: folder };
      expect(engineLocalAppId("/repo/services/example", env, "linux")).toBe("es33w");
      expect(engineLocalAppId("/repo/services/other", env, "linux")).toBeUndefined();
      expect(engineLocalAppId("/repo/services/example", { HOME: folder }, "linux")).toBeUndefined();
      // A registry that is there but is not one: the error says which file could not be read.
      const broken = mkdtempSync(join(tmpdir(), "stackra-engine-registry-broken-"));
      try {
        writeFileSync(join(broken, "encore.db"), "not a database");
        expect(() =>
          engineLocalAppId("/repo/services/example", { ENCORE_CONFIG_DIR: broken }, "linux"),
        ).toThrow(`cannot read the engine's app registry ${join(broken, "encore.db")}`);
      } finally {
        rmSync(broken, { recursive: true, force: true });
      }
    } finally {
      rmSync(folder, { recursive: true, force: true });
    }
  });
});
