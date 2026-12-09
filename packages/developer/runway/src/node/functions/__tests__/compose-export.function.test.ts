/**
 * Stackra file contract:
 * Purpose: unit tests of `composeExport` and `composeMemberRootsOf` (STA-3273, plan A16): from a folder inside the
 *          repository, the export hands the exporter the repository root and every `services/` folder holding a
 *          `package.json` (sorted; a folder without one and a plain file are not members) and answers the folder it
 *          wrote; it refuses an environment that does not ship to compose and a repository with no member before the
 *          exporter runs, and a refusal of the exporter names each code.
 * Boundary: test only; temporary repositories in the Compose proof's shape; the exporter is a fake that writes
 *           nothing.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0352 (gen is Runway's build step); STA-3273.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "@stackra/testing";

import { RunwayUnresolvedError } from "#core/errors/runway-unresolved.error";
import { composeRepository } from "#node/functions/__tests__/fixtures/compose-repository.fixture";
import { composeExport } from "#node/functions/compose-export.function";
import { composeMemberRootsOf } from "#node/functions/compose-member-roots-of.function";
import type { ComposeExporter } from "#node/types/compose-exporter.type";

/** A repository whose two service members have a package.json, beside a folder and a file that are not members. */
function withMembers(): string {
  const root = composeRepository({ facts: false });
  for (const member of ["channels", "catalogue"])
    writeFileSync(join(root, "services", member, "package.json"), `{"name":"@acme/${member}"}\n`);
  mkdirSync(join(root, "services", "notes"), { recursive: true });
  writeFileSync(join(root, "services", "encore.app"), '{"id":"acme"}\n');
  return root;
}

/** An exporter that records its calls and answers `errors`. */
function fakeExporter(errors: { code: string; message: string }[] = []): {
  readonly exporter: ComposeExporter;
  readonly calls: (readonly [string, readonly string[]])[];
} {
  const calls: (readonly [string, readonly string[]])[] = [];
  return {
    exporter: (root, members) => {
      calls.push([root, members]);
      return { folder: ".stackra/build/app", errors };
    },
    calls,
  };
}

describe("composeMemberRootsOf", () => {
  it("lists every services/ folder with a package.json, sorted, and nothing without services/", () => {
    expect(composeMemberRootsOf(withMembers())).toEqual([
      "services/catalogue",
      "services/channels",
    ]);
    expect(composeMemberRootsOf(join(withMembers(), "services", "notes"))).toEqual([]);
  });
});

describe("composeExport", () => {
  it("exports the members from the repository root above the working folder", () => {
    const root = withMembers();
    const { exporter, calls } = fakeExporter();
    expect(composeExport(join(root, "services", "catalogue"), "production", exporter)).toEqual({
      root,
      folder: ".stackra/build/app",
      members: ["services/catalogue", "services/channels"],
    });
    expect(calls).toEqual([[root, ["services/catalogue", "services/channels"]]]);
  });

  it("refuses an environment that does not ship to compose, and a repository with no member, before exporting", () => {
    const { exporter, calls } = fakeExporter();
    expect(() => composeExport(withMembers(), "qa", exporter)).toThrow(RunwayUnresolvedError);
    expect(() =>
      composeExport(composeRepository({ facts: false }), "production", exporter),
    ).toThrow(/holds no service member/);
    expect(calls).toEqual([]);
  });

  it("names each refusal of the exporter", () => {
    const { exporter } = fakeExporter([
      {
        code: "build_lockfile_drift",
        message: "services/catalogue differs from its lockfile entry",
      },
      { code: "build_git_dependency", message: "left-pad is a git dependency" },
    ]);
    expect(() => composeExport(withMembers(), "production", exporter)).toThrow(
      "the build folder export refused and wrote nothing: build_lockfile_drift: services/catalogue differs from its lockfile entry; build_git_dependency: left-pad is a git dependency",
    );
  });
});
