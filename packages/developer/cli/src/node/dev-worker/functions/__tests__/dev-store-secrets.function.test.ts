/**
 * Stackra file contract:
 * Purpose: unit tests of `devStoreSecrets` (STA-3671): a local Workers run gets a dev tenant root key in the preset's
 *          form (`r1:<random>`) when the Worker reads it and the run has none, saved in the workspace's dev-secrets
 *          file (mode 0600, other entries kept) so the next run reuses it; a saved value is reused, a name the run
 *          already carries or the Worker does not read is left out, and a secret no preset generates gets nothing.
 * Boundary: test only; a temporary workspace and a fixed random source.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0542 (decision 11); ADR 0525 (amendment of 2026-11-10);
 *                     STA-3671.
 */
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "@stackra/testing";

import { devStoreSecrets } from "#node/dev-worker/functions/dev-store-secrets.function";

/** The secret the `secret` KeyProvider's preset generates. */
const ROOT_KEYS = "STACKRA_TENANT_ROOT_KEYS";

let root = "";

/** The workspace's dev-secrets file. */
const file = (): string => join(root, ".stackra", "dev-secrets.json");

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "stackra-cli-"));
});

afterEach(() => {
  rmSync(root, { recursive: true, force: true });
});

describe("devStoreSecrets", () => {
  it("generates the root key in the preset's form and saves it for the next run", () => {
    const values = devStoreSecrets(root, [ROOT_KEYS, "SESSION_SECRET"], {}, () => "abc");
    // SESSION_SECRET is no preset's: `stackra dev secrets init` keeps owning it.
    expect(values).toEqual({ [ROOT_KEYS]: "r1:abc" });
    expect(JSON.parse(readFileSync(file(), "utf8"))).toEqual({ [ROOT_KEYS]: "r1:abc" });
    expect(statSync(file()).mode & 0o777).toBe(0o600);
    // The next run reuses it, so the keys PGlite holds still open.
    expect(devStoreSecrets(root, [ROOT_KEYS], {}, () => "other")).toEqual({
      [ROOT_KEYS]: "r1:abc",
    });
  });

  it("keeps the file's other entries and reuses a saved value", () => {
    mkdirSync(join(root, ".stackra"));
    writeFileSync(file(), JSON.stringify({ SESSION_SECRET: "s", [ROOT_KEYS]: "r1:saved" }));
    expect(devStoreSecrets(root, [ROOT_KEYS], {}, () => "new")).toEqual({
      [ROOT_KEYS]: "r1:saved",
    });
    expect(JSON.parse(readFileSync(file(), "utf8"))).toEqual({
      SESSION_SECRET: "s",
      [ROOT_KEYS]: "r1:saved",
    });
  });

  it("adds nothing the run carries or the Worker does not read", () => {
    expect(devStoreSecrets(root, [ROOT_KEYS], { [ROOT_KEYS]: "r1:held" })).toEqual({});
    expect(devStoreSecrets(root, ["SESSION_SECRET"], {})).toEqual({});
    expect(existsSync(file())).toBe(false);
  });

  it("generates 32 random bytes, base64url, by default", () => {
    const value = devStoreSecrets(root, [ROOT_KEYS], {})[ROOT_KEYS] ?? "";
    expect(value).toMatch(/^r1:[A-Za-z0-9_-]{43}$/);
  });
});
