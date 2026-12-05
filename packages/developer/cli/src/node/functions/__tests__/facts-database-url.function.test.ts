/**
 * Stackra file contract:
 * Purpose: unit tests of `factsDatabaseUrl`: it answers the `postgres` entry's `url` of the dev facts file at the
 *          workspace root around the member when it is on this machine, and nothing when there is no file, no
 *          `postgres` entry, a broken file, or an address on another host (review L1).
 * Boundary: test only; the workspace is a temp folder with a `pnpm-workspace.yaml` and a written facts file.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); STA-3299; ADR 0296 (decision 1: the dev facts).
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "@stackra/testing";

import { factsDatabaseUrl } from "#node/functions/facts-database-url.function";

let root: string;
let member: string;

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "stackra-facts-db-"));
  writeFileSync(join(root, "pnpm-workspace.yaml"), "packages: []\n");
  member = join(root, "services", "shop");
  mkdirSync(member, { recursive: true });
});

afterEach(() => {
  rmSync(root, { recursive: true, force: true });
});

/** Writes the facts file at the workspace root. */
function writeFacts(content: string): void {
  mkdirSync(join(root, ".stackra", "dev"), { recursive: true });
  writeFileSync(join(root, ".stackra", "dev", "ports.json"), content);
}

describe(factsDatabaseUrl, () => {
  it("answers the postgres entry's url from the workspace root's facts", () => {
    writeFacts(
      JSON.stringify({
        version: 1,
        infra: {
          gateway: { port: 4000, url: "http://localhost:4000" },
          postgres: { port: 5432, url: "postgres://127.0.0.1:5432/shop" },
        },
      }),
    );
    expect(factsDatabaseUrl(member)).toBe("postgres://127.0.0.1:5432/shop");
  });

  it("ignores an address on another host, so a shipped facts file cannot redirect a dev command", () => {
    writeFacts(
      JSON.stringify({
        version: 1,
        infra: { postgres: { port: 5432, url: "postgres://db.example.com:5432/shop" } },
      }),
    );
    expect(factsDatabaseUrl(member)).toBeUndefined();
  });

  it("answers nothing without a file, without a postgres entry, or for a broken file", () => {
    expect(factsDatabaseUrl(member)).toBeUndefined();
    writeFacts(JSON.stringify({ version: 1, infra: { gateway: { port: 4000 } } }));
    expect(factsDatabaseUrl(member)).toBeUndefined();
    writeFacts("{ not json");
    expect(factsDatabaseUrl(member)).toBeUndefined();
  });
});
