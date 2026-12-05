/**
 * Stackra file contract:
 * Purpose: unit tests of the app CI generator (STA-3278): `renderCiFiles` renders the template's three profiles
 *          (minimal, internal, full: their root runway fixtures, with the registry login the `internal` and `full`
 *          gates add as a `ci.setup` step) byte for byte as the golden files in `fixtures/ci/`; the output is marked
 *          generated on its first line, names the `Quality Gate` job inline, runs `stackra check` once, pins every
 *          action by commit SHA and asks for `id-token: write` only when a setup step does; `ci.eject` renders nothing;
 *          `ciPlanOf` applies the defaults and refuses a `ci` block its schema refuses (an unpinned action, a misspelt
 *          key), as `parseRunway` does for the whole root; every `CiProvider` has a renderer behind the one
 *          `CiRenderer` port; `isGeneratedCiFile` reads the marker on the first line only.
 * Boundary: test only; reads the template fixtures beside it. The golden files are vitest file snapshots: after an
 *           intended change to the renderer, run this file with `vitest run -u` and review the diff of
 *           `fixtures/ci/*.yml` before committing it. They are `.yml`, so core's format check and its spelling
 *           configuration see them as an app's would.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0269 (tests import @stackra/testing); ADR 0352 (amendment
 *                     2026-12-05); ADR 0019 (actions pinned by SHA).
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { Enum } from "@stackra/contracts";
import { describe, expect, it } from "@stackra/testing";

import { parse } from "yaml";

import { CI_RENDERERS } from "#core/constants/ci-renderers.constant";
import { CiProvider } from "#core/enums/ci-provider.enum";
import { RunwayInvalidError } from "#core/errors/runway-invalid.error";
import { ciPlanOf } from "#core/functions/ci-plan-of.function";
import { isGeneratedCiFile } from "#core/functions/is-generated-ci-file.function";
import { parseRunway } from "#core/functions/parse-runway.function";
import { renderCiFiles } from "#core/functions/render-ci-files.function";
import { withoutEngineBlock } from "#core/functions/__tests__/fixtures/without-engine-block.fixture";

/** The fixtures folder beside this file. */
const FIXTURES = join(import.meta.dirname, "fixtures");

/** A template root runway fixture, parsed, without the engine block 0.34.0 removed. */
function fixture(name: string): Record<string, unknown> {
  return parse(withoutEngineBlock(readFileSync(join(FIXTURES, name), "utf8"))) as Record<
    string,
    unknown
  >;
}

/**
 * The registry login the `internal` and `full` profiles run before the install: the template's local composite
 * action, which decrypts the read token over OIDC.
 */
const REGISTRY_LOGIN = {
  setup: [{ name: "Registry auth", uses: "./.github/actions/registry-auth", idToken: true }],
};

/** The three profiles: the root runway each one ships, with the `ci` block it needs. */
const PROFILES = {
  minimal: fixture("template-minimal-root-runway.fixture.yaml"),
  internal: { ...fixture("template-internal-root-runway.fixture.yaml"), ci: REGISTRY_LOGIN },
  full: { ...fixture("template-root-runway.fixture.yaml"), ci: REGISTRY_LOGIN },
};

/** The error `ciPlanOf` throws for a root whose `ci` block is `ci`; fails the test when it accepts it. */
function refused(ci: unknown): RunwayInvalidError {
  try {
    ciPlanOf({ ci });
  } catch (error) {
    if (error instanceof RunwayInvalidError) return error;
    throw error;
  }
  throw new Error("ciPlanOf accepted it");
}

describe("renderCiFiles", () => {
  for (const [profile, root] of Object.entries(PROFILES))
    it(`renders the ${profile} profile's Quality Gate as its golden file`, async () => {
      // The root, ci block included, is a valid runway, so the profile's committed file passes `stackra validate`.
      expect(() => parseRunway("root", root)).not.toThrow();
      const files = renderCiFiles(root);
      expect(files.map((file) => file.path)).toEqual([".github/workflows/ci.yml"]);
      await expect(files[0]?.text).toMatchFileSnapshot(join(FIXTURES, "ci", `${profile}.ci.yml`));
    });

  it("marks the file generated, keeps the gate inline as Quality Gate and pins every action", () => {
    const [file] = renderCiFiles(PROFILES.minimal);
    const text = file?.text ?? "";
    expect(isGeneratedCiFile(text)).toBe(true);
    expect(text).toMatch(/^ {4}name: Quality Gate$/m);
    expect(text).not.toMatch(/^\s+uses: .*\.github\/workflows\//m);
    expect(text).toContain("run: pnpm exec stackra check --format github --keep-going");
    for (const [, uses] of text.matchAll(/^\s+(?:- )?uses: (\S+)/gm))
      expect(uses).toMatch(/^(?:\.\/|[\w.-]+\/[\w./-]+@[0-9a-f]{40}$)/);
    expect(text).not.toContain("id-token");
    expect(text.endsWith("\n") && !text.endsWith("\n\n")).toBe(true);
  });

  it("asks for id-token only for a setup step that needs it, and passes the branch and allowed skips", () => {
    const [file] = renderCiFiles({
      ci: {
        branch: "trunk",
        allowSkip: ["deps", "migrations"],
        setup: [{ name: "Login", uses: "acme/login@0123456789abcdef0123456789abcdef01234567" }],
      },
    });
    const text = file?.text ?? "";
    expect(text).not.toContain("id-token");
    expect(text.match(/branches: \[trunk\]/g)).toHaveLength(2);
    expect(text).toContain(
      "--keep-going --allow-skip deps,migrations ${STACKRA_TESTS:+--with-tests}",
    );
    expect(text).toContain(
      "      - name: Login\n        uses: acme/login@0123456789abcdef0123456789abcdef01234567\n",
    );
    expect(renderCiFiles(PROFILES.internal)[0]?.text).toContain("      id-token: write\n");
  });

  it("renders nothing for an app that ejected", () => {
    expect(renderCiFiles({ ...PROFILES.minimal, ci: { eject: true } })).toEqual([]);
  });
});

describe("ciPlanOf", () => {
  it("applies the defaults to a root without a ci block", () => {
    expect(ciPlanOf(PROFILES.minimal)).toEqual({
      provider: CiProvider.Github,
      branch: "main",
      allowSkip: [],
      setup: [],
    });
    expect(ciPlanOf(undefined)?.branch).toBe("main");
  });

  it("refuses an unpinned action, a misspelt key and a step name that could break the YAML", () => {
    expect(refused({ setup: [{ name: "Login", uses: "acme/login@v1" }] }).issues[0]?.path).toBe(
      "ci.setup.0.uses",
    );
    expect(refused({ ejected: true }).issues[0]?.path).toBe("ci");
    expect(refused({ setup: [{ name: "a: b", uses: "./x" }] }).issues[0]?.path).toBe(
      "ci.setup.0.name",
    );
    // The whole-root parse refuses the same block.
    expect(() => parseRunway("root", { ...PROFILES.minimal, ci: { ejected: true } })).toThrow(
      RunwayInvalidError,
    );
  });
});

describe("the CiRenderer port", () => {
  it("has one renderer per provider, each answering for its own provider", () => {
    for (const provider of Enum.values(CiProvider))
      expect(CI_RENDERERS[provider].provider).toBe(provider);
  });

  it("reads the generated marker on the first line only", () => {
    expect(isGeneratedCiFile("# @generated by stackra gen from runway.yaml\nname: CI\n")).toBe(
      true,
    );
    expect(isGeneratedCiFile("name: CI\n# @generated by stackra gen\n")).toBe(false);
    expect(isGeneratedCiFile("")).toBe(false);
  });
});
