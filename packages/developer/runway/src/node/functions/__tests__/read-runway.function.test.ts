/**
 * Stackra file contract:
 * Purpose: unit tests of `readRunway`: a block-style runway file is read, parsed as YAML and checked for its kind; a
 *          missing file, YAML with a duplicate key and a document that breaks the schema each fail as
 *          `RunwayInvalidError` naming the file. A root runway is read with Runway's layers (plan item A42): each of
 *          the template's three shipped root runways keeps every value the plain schema check returns and gives
 *          the same deploy targets and sizes in every environment, so a full-form file loads as before; the
 *          template's minimal root with `environments: {}` reads the same dev values as with its dev block, and
 *          all four environments; a deployed environment with no `destinations` reads `compose` for its services,
 *          never the engine's cloud; a member runway is returned as written.
 * Boundary: test only; writes throwaway files in the OS temp directory and reads the template fixtures (copies of
 *           its files at 20a177a, without the engine block removed in 0.34.0) from the core tests' fixtures folder.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0296 (decisions 1, 2 and 6); plan A42 (layers 1 to 4).
 */
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { Enum } from "@stackra/contracts";
import { afterEach, beforeEach, describe, expect, it } from "@stackra/testing";
import { parse } from "yaml";

import { RunwayEnvironment } from "#core/enums/runway-environment.enum";
import { RunwayInvalidError } from "#core/errors/runway-invalid.error";
import { deployTargets } from "#core/functions/deploy-targets.function";
import { environmentSizesOf } from "#core/functions/environment-sizes-of.function";
import { parseRunway } from "#core/functions/parse-runway.function";
import { withoutEngineBlock } from "#core/functions/__tests__/fixtures/without-engine-block.fixture";
import { readRunway } from "#node/functions/read-runway.function";

let directory: string;

beforeEach(() => {
  directory = mkdtempSync(join(tmpdir(), "stackra-runway-"));
});

afterEach(() => {
  rmSync(directory, { recursive: true, force: true });
});

/** Writes `runway.yaml` with the given lines and returns its path. */
function runwayFile(...lines: string[]): string {
  const file = join(directory, "runway.yaml");
  writeFileSync(file, `${lines.join("\n")}\n`);
  return file;
}

/**
 * A template fixture's text (the core fixtures folder holds the template's files at 20a177a), without the engine
 * block removed in 0.34.0, as an upgraded app has it.
 */
const fixture = (name: string): string =>
  withoutEngineBlock(
    readFileSync(
      new URL(`../../../core/functions/__tests__/fixtures/${name}.fixture.yaml`, import.meta.url),
      "utf8",
    ),
  );

describe("readRunway", () => {
  it("reads and checks a service runway", () => {
    const file = runwayFile(
      '$schema: "@stackra/runway/schema/service.json"',
      "version: 3",
      "secrets: [RESEND_API_KEY, WEB_PUSH_VAPID_PRIVATE_KEY]",
      "environments:",
      "  dev:",
      "    port: 4002",
      "    config:",
      "      notifications.delivery:",
      "        transport: memory",
    );

    const runway = readRunway(file, "service");
    expect(runway.secrets).toEqual(["RESEND_API_KEY", "WEB_PUSH_VAPID_PRIVATE_KEY"]);
    expect(runway.environments.dev?.config?.["notifications.delivery"]).toEqual({
      transport: "memory",
    });
  });

  it("fails naming the file when it is missing, not YAML or invalid", () => {
    expect(() => readRunway(join(directory, "absent.yaml"), "app")).toThrow(RunwayInvalidError);

    const duplicate = runwayFile("version: 3", "version: 3", "environments: {}");
    expect(() => readRunway(duplicate, "app")).toThrow(/Not readable as YAML/);

    const invalid = runwayFile("version: 3", "member: console", "environments: {}");
    let caught: unknown;
    try {
      readRunway(invalid, "app");
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(RunwayInvalidError);
    expect((caught as RunwayInvalidError).source).toBe(invalid);
  });

  it.each([
    "template-root-runway",
    "template-internal-root-runway",
    "template-minimal-root-runway",
  ])("reads the template's %s with every value it sets, and the same targets and sizes", (name) => {
    const text = fixture(name);
    const layered = readRunway(runwayFile(text), "root");
    const plain = parseRunway("root", parse(text));
    // Every value of the plain read stays; the layers only add values the file left out.
    expect(layered).toMatchObject(plain as Record<string, unknown>);
    for (const environment of Enum.values(RunwayEnvironment)) {
      if (plain.environments[environment] === undefined) continue;
      // Same targets; a target's scope (its environment block) may also hold defaults the file left out.
      expect(deployTargets(layered, environment)).toMatchObject(deployTargets(plain, environment));
      expect(environmentSizesOf(layered, environment)).toEqual(
        environmentSizesOf(plain, environment),
      );
    }
  });

  it("reads the minimal root with environments: {} with the same dev values, and all four environments", () => {
    const full = fixture("template-minimal-root-runway");
    // Everything from `environments:` on only repeats the built-in dev gateway, dashboard and lane step.
    const short = `${full.slice(0, full.indexOf("\nenvironments:"))}\nenvironments: {}\n`;
    expect(short).not.toContain("portStep");
    const shortRoot = readRunway(runwayFile(short), "root");
    expect(shortRoot.environments.dev).toEqual(
      readRunway(runwayFile(full), "root").environments.dev,
    );
    expect(shortRoot.environments.dev?.lanes?.portStep).toBe(100);
    expect(Object.keys(shortRoot.environments)).toEqual([
      "dev",
      "preview",
      "staging",
      "production",
    ]);
  });

  it("sends a deployed environment's services to compose when it names no destinations", () => {
    const root = readRunway(
      runwayFile("version: 3", "project: shop", "environments:", "  production:", "    region: me"),
      "root",
    );
    expect(root.environments.production?.destinations).toEqual({ services: "compose" });
    expect(JSON.stringify(root)).not.toContain("encore-cloud");
  });

  it("returns a member runway as written, with no inherited value", () => {
    expect(readRunway(runwayFile("version: 3", "environments: {}"), "service")).toEqual({
      version: 3,
      environments: {},
    });
  });
});
