/**
 * Stackra file contract:
 * Purpose: unit tests of `readRunways`: the root runway and every member runway under `apps/`, `services/` and
 *          `workers/`, each with its member root, parsed as plain YAML; a member folder without a runway and a
 *          missing member root are skipped; a missing root runway fails. The root takes Runway's built-in defaults
 *          (plan item A42: all four environments when it names none), as `readRunway` gives it; a member runway is
 *          returned as written.
 * Boundary: test only; writes a throwaway repository in the OS temp directory.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0170; ADR 0296; ADR 0284.
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "@stackra/testing";

import { RunwayInvalidError } from "#core/errors/runway-invalid.error";
import { readRunways } from "#node/functions/read-runways.function";

let repository: string;

beforeEach(() => {
  repository = mkdtempSync(join(tmpdir(), "stackra-runway-runways-"));
});

afterEach(() => {
  rmSync(repository, { recursive: true, force: true });
});

/** Writes `text` at `path` under the repository. */
function put(path: string, text: string): void {
  mkdirSync(dirname(join(repository, path)), { recursive: true });
  writeFileSync(join(repository, path), text);
}

describe("readRunways", () => {
  it("reads the root runway and every member runway with its member root", () => {
    put("runway.yaml", "version: 3\nproject: acme\nenvironments: {}\n");
    put("services/api/runway.yaml", "secrets:\n  - STRIPE_SECRET_KEY\n");
    put("workers/edge/runway.yaml", "secrets: []\n");
    put("apps/console/package.json", "{}");

    const runways = readRunways(repository);

    // Runway's defaults for a root that names no environment (A42): all four, self-hosted; the file's own keys
    // are unchanged.
    expect(runways.root).toMatchObject({
      version: 3,
      project: "acme",
      hosting: "compose",
      environments: {
        dev: { infra: { gateway: { port: 4000, dashboard: 9400 } }, lanes: { portStep: 100 } },
        production: { destinations: { services: "compose" }, tier: "launch" },
      },
    });
    expect(Object.keys(runways.root.environments ?? {})).toEqual([
      "dev",
      "preview",
      "staging",
      "production",
    ]);
    expect(runways.members).toEqual([
      { member: "api", folder: "services", runway: { secrets: ["STRIPE_SECRET_KEY"] } },
      { member: "edge", folder: "workers", runway: { secrets: [] } },
    ]);
  });

  it("adds the names a member's committed manifest declares, with their environments (STA-2104)", () => {
    put("runway.yaml", "version: 3\nproject: acme\n");
    put("services/api/runway.yaml", "secrets: []\n");
    put(
      "services/api/stackra.manifest.json",
      JSON.stringify({
        env: [
          { name: "API_ORIGIN", kind: "config" },
          { name: "STRIPE_SECRET_KEY", environments: ["production"] },
        ],
      }),
    );

    expect(readRunways(repository).members[0]?.env).toEqual([
      { name: "API_ORIGIN", kind: "config" },
      { name: "STRIPE_SECRET_KEY", environments: ["production"] },
    ]);
  });

  it("refuses a root that still holds the removed engine block, as parseRunway does", () => {
    put(
      "runway.yaml",
      'version: 3\nproject: acme\nproviders:\n  encore:\n    app: ""\nenvironments: {}\n',
    );

    expect(() => readRunways(repository)).toThrow(RunwayInvalidError);
    expect(() => readRunways(repository)).toThrow(/runway_engine_block_removed/);
  });

  it("fails without a root runway", () => {
    put("services/api/runway.yaml", "secrets: []\n");

    expect(() => readRunways(repository)).toThrow(/ENOENT/);
  });
});
