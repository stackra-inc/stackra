/**
 * Stackra file contract:
 * Purpose: unit tests of `planBuildLockfile` (STA-3273, review H3, re-review R-M2):
 *          - two members' production dependencies become one importer at their locked versions, with every package
 *            they reach (a peer-suffixed snapshot included) and nothing else: no dev dependency, no unreached package,
 *            no catalog;
 *          - the overrides are carried, and the patch of a reached package is kept, with its path, while the patch of
 *            an unreached one is dropped;
 *          - an extra is taken at the version a member resolved it to, never a newer one elsewhere in the workspace,
 *            and refused when no member resolves it;
 *          - a local tarball package is carried to `tarballs/`, every reference to it relocated, and its catalog
 *            reference read through its override when checking for staleness, as pnpm records it;
 *          - an optional peer nothing else reaches is left out, edge and package, and one a member depends on stays;
 *          - only a test or build tool is left out (reported), a possible runtime driver stays, and a left-out package
 *            the runtime imports is refused (R4-M4); two tarballs sharing a file name get a name each;
 *          - an npm alias, direct or reached, is followed to its target's own entry, and a direct one is declared
 *            with its `npm:` specifier;
 *          - each refusal returns no document: no lockfile, a member missing from it, a `package.json` that differs
 *            from its importer (a stale lockfile), a project package, two locked versions of one package, a missing
 *            snapshot, a package with no integrity hash, a patch with no file named.
 * Boundary: test only; pure, the in-memory lockfile fixture.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0352; the 2026-12-04 loop 1 plan, step 10.
 */
import { describe, expect, it } from "@stackra/testing";

import {
  BUILD_LOCKFILE,
  BUILD_MANIFESTS,
  BUILD_PATCHES,
} from "#core/__tests__/fixtures/build-lockfile.fixture";
import { planBuildLockfile } from "#core/functions/plan-build-lockfile.function";

/** The proof's two members, with their declared dependencies. */
const MEMBERS = Object.entries(BUILD_MANIFESTS).map(([root, dependencies]) => ({
  root,
  dependencies,
}));

/** The catalogue member alone. */
const CATALOGUE = MEMBERS.filter((member) => member.root === "services/catalogue");

/** A lockfile where `lib` declares vitest as an optional peer, with the importer's `direct` dependencies. */
function lockfileWith(
  direct: Record<string, { specifier: string; version: string }>,
): Record<string, unknown> {
  return {
    lockfileVersion: "9.0",
    importers: { "services/example": { dependencies: direct } },
    packages: {
      "lib@1.0.0": {
        resolution: { integrity: "sha512-test-lib" },
        peerDependencies: { vitest: "5.0.5" },
        peerDependenciesMeta: { vitest: { optional: true } },
      },
      "ms@2.1.3": { resolution: { integrity: "sha512-test-ms" } },
      "vitest@5.0.5": { resolution: { integrity: "sha512-test-vitest" } },
    },
    snapshots: {
      "lib@1.0.0(vitest@5.0.5)": { dependencies: { ms: "2.1.3", vitest: "5.0.5" } },
      "ms@2.1.3": {},
      "vitest@5.0.5": {},
    },
  };
}

/** A local tarball of the app package in `folder`, as a lockfile names it. */
const tarball = (folder: string): string => `file:../${folder}/stackra-app-0.33.1.tgz`;

describe("planBuildLockfile", () => {
  it("keeps one importer and exactly the packages the production dependencies reach", () => {
    const lock = planBuildLockfile({
      lockfile: BUILD_LOCKFILE,
      members: MEMBERS,
      patches: BUILD_PATCHES,
    });
    expect(lock.errors).toEqual([]);
    expect(lock.dependencies).toEqual({
      "encore.dev": "1.58.10",
      kleur: "4.1.5",
      ms: "2.1.3",
      pg: "8.13.1",
    });
    const document = lock.document as Record<string, Record<string, unknown>>;
    expect(document["importers"]).toEqual({
      ".": {
        dependencies: {
          "encore.dev": { specifier: "1.58.10", version: "1.58.10" },
          kleur: { specifier: "4.1.5", version: "4.1.5" },
          ms: { specifier: "2.1.3", version: "2.1.3" },
          pg: { specifier: "8.13.1", version: "8.13.1" },
        },
      },
    });
    expect(Object.keys(document["packages"] ?? {})).toEqual([
      "encore.dev@1.58.10",
      "kleur@4.1.5",
      "ms@2.1.3",
      "pg-cloudflare@1.1.1",
      "pg-pool@3.7.0",
      "pg@8.13.1",
    ]);
    expect(Object.keys(document["snapshots"] ?? {})).toContain("pg-pool@3.7.0(pg@8.13.1)");
    expect(JSON.stringify(document)).not.toContain('vitest@5.0.5":{"resolution');
    expect(JSON.stringify(document)).not.toContain("catalog");
  });

  it("carries the overrides and the patch of a reached package only", () => {
    const lock = planBuildLockfile({
      lockfile: BUILD_LOCKFILE,
      members: MEMBERS,
      patches: BUILD_PATCHES,
    });
    const document = lock.document as Record<string, unknown>;
    expect(document["overrides"]).toEqual({ "ms@<2.1.3": "2.1.3" });
    expect(lock.overrides).toEqual({ "ms@<2.1.3": "2.1.3" });
    expect(Object.keys(document["patchedDependencies"] as object)).toEqual(["kleur@4.1.5"]);
    expect(lock.patches).toEqual({ "kleur@4.1.5": "patches/kleur@4.1.5.patch" });
  });

  it("takes an extra at the version a member resolved, never a newer one elsewhere, and refuses one no member reaches", () => {
    const lock = planBuildLockfile({
      lockfile: BUILD_LOCKFILE,
      members: MEMBERS,
      extras: ["pg"],
      patches: BUILD_PATCHES,
    });
    expect(lock.dependencies["pg"]).toBe("8.13.1");
    const alone = planBuildLockfile({
      lockfile: BUILD_LOCKFILE,
      members: CATALOGUE,
      extras: ["pg"],
    });
    expect(alone.document).toBeUndefined();
    expect(alone.errors.map((error) => error.code)).toEqual(["build_lockfile_extra_missing"]);
  });

  it("carries a local tarball package, its catalog reference read through its override when checking for staleness", () => {
    const abs = "file:/work/tarballs/stackra-app-0.33.1.tgz";
    const lockfile = {
      lockfileVersion: "9.0",
      catalogs: { stackra: { "@stackra/app": { specifier: abs, version: "0.33.1" } } },
      overrides: {
        "@stackra/app": abs,
        "@stackra/unused": "file:/work/tarballs/stackra-unused-0.33.1.tgz",
      },
      importers: {
        "services/example": {
          dependencies: {
            "@stackra/app": {
              specifier: abs,
              version: "file:../tarballs/stackra-app-0.33.1.tgz(react@19.3.0)",
            },
          },
        },
      },
      packages: {
        "@stackra/app@file:../tarballs/stackra-app-0.33.1.tgz": {
          resolution: {
            integrity: "sha512-test-app",
            tarball: "file:../tarballs/stackra-app-0.33.1.tgz",
          },
          version: "0.33.1",
        },
        "react@19.3.0": { resolution: { integrity: "sha512-test-react" } },
      },
      snapshots: {
        "@stackra/app@file:../tarballs/stackra-app-0.33.1.tgz(react@19.3.0)": {
          dependencies: { react: "19.3.0" },
        },
        "react@19.3.0": {},
      },
    };
    const lock = planBuildLockfile({
      lockfile,
      members: [{ root: "services/example", dependencies: { "@stackra/app": "catalog:stackra" } }],
    });
    expect(lock.errors).toEqual([]);
    expect(lock.tarballs).toEqual({
      "tarballs/stackra-app-0.33.1.tgz": "../tarballs/stackra-app-0.33.1.tgz",
    });
    expect(lock.dependencies).toEqual({ "@stackra/app": "file:tarballs/stackra-app-0.33.1.tgz" });
    const text = JSON.stringify(lock.document);
    expect(text).not.toContain("../tarballs");
    expect(text).not.toContain("/work/");
    expect(text).toContain('"tarball":"file:tarballs/stackra-app-0.33.1.tgz"');
    expect(lock.overrides).toEqual({
      "@stackra/app": "file:tarballs/stackra-app-0.33.1.tgz",
      "@stackra/unused": "file:tarballs/stackra-unused-0.33.1.tgz",
    });
  });

  it("follows an npm alias, direct or reached, to its target's own entry", () => {
    const lockfile = {
      lockfileVersion: "9.0",
      importers: {
        "services/example": {
          dependencies: {
            ts6: { specifier: "npm:typescript@6.0.3", version: "typescript@6.0.3" },
            tool: { specifier: "1.0.0", version: "1.0.0" },
          },
        },
      },
      packages: {
        "typescript@6.0.3": { resolution: { integrity: "sha512-test-typescript" } },
        "tool@1.0.0": { resolution: { integrity: "sha512-test-tool" } },
      },
      snapshots: {
        "typescript@6.0.3": {},
        "tool@1.0.0": { dependencies: { typescript6: "typescript@6.0.3" } },
      },
    };
    const lock = planBuildLockfile({
      lockfile,
      members: [
        {
          root: "services/example",
          dependencies: { ts6: "npm:typescript@6.0.3", tool: "1.0.0" },
        },
      ],
    });
    expect(lock.errors).toEqual([]);
    expect(lock.dependencies).toEqual({ tool: "1.0.0", ts6: "npm:typescript@6.0.3" });
    const document = lock.document as Record<string, Record<string, unknown>>;
    expect(Object.keys(document["packages"] ?? {})).toEqual(["tool@1.0.0", "typescript@6.0.3"]);
  });

  it("leaves out an optional peer nothing else reaches, and keeps one a member depends on", () => {
    const lib = { specifier: "1.0.0", version: "1.0.0(vitest@5.0.5)" };
    const alone = planBuildLockfile({
      lockfile: lockfileWith({ lib }),
      members: [{ root: "services/example", dependencies: { lib: "1.0.0" } }],
    });
    expect(alone.errors).toEqual([]);
    const document = alone.document as Record<string, Record<string, unknown>>;
    expect(Object.keys(document["packages"] ?? {})).toEqual(["lib@1.0.0", "ms@2.1.3"]);
    expect(document["snapshots"]?.["lib@1.0.0(vitest@5.0.5)"]).toEqual({
      dependencies: { ms: "2.1.3" },
    });
    const both = planBuildLockfile({
      lockfile: lockfileWith({ lib, vitest: { specifier: "5.0.5", version: "5.0.5" } }),
      members: [{ root: "services/example", dependencies: { lib: "1.0.0", vitest: "5.0.5" } }],
    });
    expect(Object.keys((both.document as Record<string, object>)["packages"] ?? {})).toContain(
      "vitest@5.0.5",
    );
  });

  it("keeps an optional peer that may be a runtime driver, reports the test tools it leaves out, and refuses a dropped one the runtime imports (R4-M4)", () => {
    const lockfile = {
      lockfileVersion: "9.0",
      importers: {
        "services/example": {
          dependencies: {
            lib: { specifier: "1.0.0", version: "1.0.0(pg-native@3.0.0)(vitest@5.0.5)" },
          },
        },
      },
      packages: {
        "lib@1.0.0": {
          resolution: { integrity: "sha512-test-lib" },
          peerDependencies: { "pg-native": "3.0.0", vitest: "5.0.5" },
          peerDependenciesMeta: { "pg-native": { optional: true }, vitest: { optional: true } },
        },
        "pg-native@3.0.0": { resolution: { integrity: "sha512-test-pg-native" } },
        "vitest@5.0.5": { resolution: { integrity: "sha512-test-vitest" } },
      },
      snapshots: {
        "lib@1.0.0(pg-native@3.0.0)(vitest@5.0.5)": {
          dependencies: { "pg-native": "3.0.0", vitest: "5.0.5" },
        },
        "pg-native@3.0.0": {},
        "vitest@5.0.5": {},
      },
    };
    const members = [{ root: "services/example", dependencies: { lib: "1.0.0" } }];
    const lock = planBuildLockfile({ lockfile, members });
    expect(lock.errors).toEqual([]);
    // the driver a package may import lazily stays; the test runner goes, and is reported
    expect(Object.keys((lock.document as Record<string, object>)["packages"] ?? {})).toEqual([
      "lib@1.0.0",
      "pg-native@3.0.0",
    ]);
    expect(lock.droppedPeers).toEqual(["vitest"]);
    // a dropped package the runtime code imports refuses the export
    const required = planBuildLockfile({ lockfile, members, required: ["vitest"] });
    expect(required.errors.map((error) => error.code)).toEqual(["build_optional_peer_required"]);
  });

  it("gives two tarballs that share a file name a name each, so neither copy overwrites the other", () => {
    const lockfile = {
      lockfileVersion: "9.0",
      importers: {
        "services/example": {
          dependencies: {
            a: { specifier: tarball("one"), version: tarball("one") },
            b: { specifier: tarball("two"), version: tarball("two") },
          },
        },
      },
      packages: {
        [`a@${tarball("one")}`]: { resolution: { integrity: "sha512-a", tarball: tarball("one") } },
        [`b@${tarball("two")}`]: { resolution: { integrity: "sha512-b", tarball: tarball("two") } },
      },
      snapshots: { [`a@${tarball("one")}`]: {}, [`b@${tarball("two")}`]: {} },
    };
    const lock = planBuildLockfile({
      lockfile,
      members: [
        { root: "services/example", dependencies: { a: tarball("one"), b: tarball("two") } },
      ],
    });
    expect(lock.errors).toEqual([]);
    const targets = Object.keys(lock.tarballs);
    expect(targets).toHaveLength(2);
    expect(new Set(targets).size).toBe(2);
    for (const target of targets)
      expect(target).toMatch(/^tarballs\/[\da-f]{8}-stackra-app-0\.33\.1\.tgz$/);
    expect(Object.values(lock.tarballs).toSorted()).toEqual([
      "../one/stackra-app-0.33.1.tgz",
      "../two/stackra-app-0.33.1.tgz",
    ]);
  });

  it("refuses a stale lockfile: a package.json that differs from its importer", () => {
    const stale = planBuildLockfile({
      lockfile: BUILD_LOCKFILE,
      members: [
        { root: "services/catalogue", dependencies: { "encore.dev": "1.58.10", ms: "2.1.4" } },
        {
          root: "services/channels",
          dependencies: { "encore.dev": "1.58.10", kleur: "4.1.5", pg: "8.13.1", zod: "4.0.0" },
        },
      ],
      patches: BUILD_PATCHES,
    });
    expect(stale.document).toBeUndefined();
    expect(stale.errors.map((error) => `${error.code} ${error.subject}`)).toEqual([
      "build_lockfile_stale ms",
      "build_lockfile_stale zod",
    ]);
  });

  it("refuses a missing lockfile or member, a project package, a conflict, a hole, a git package and a patch with no file", () => {
    expect(
      planBuildLockfile({ lockfile: undefined, members: MEMBERS }).errors.map(
        (error) => error.code,
      ),
    ).toEqual(["build_lockfile_missing"]);
    expect(
      planBuildLockfile({
        lockfile: BUILD_LOCKFILE,
        members: [{ root: "services/orders", dependencies: {} }],
      }).document,
    ).toBeUndefined();
    const broken = {
      ...BUILD_LOCKFILE,
      importers: {
        ...BUILD_LOCKFILE.importers,
        "services/catalogue": {
          dependencies: {
            kleur: { specifier: "4.1.4", version: "4.1.4" },
            gitpkg: { specifier: "git+https://example.invalid/gitpkg.git", version: "1.0.0" },
            "@acme/kit": { specifier: "workspace:*", version: "link:../../packages/kit" },
          },
        },
      },
    };
    const bad = planBuildLockfile({
      lockfile: broken,
      members: [
        {
          root: "services/catalogue",
          dependencies: {
            kleur: "4.1.4",
            gitpkg: "git+https://example.invalid/gitpkg.git",
            "@acme/kit": "workspace:*",
          },
        },
        { root: "services/channels", dependencies: BUILD_MANIFESTS["services/channels"] ?? {} },
      ],
    });
    expect(bad.document).toBeUndefined();
    expect(bad.errors.map((error) => error.code).toSorted()).toEqual([
      "build_dependency_conflict",
      "build_lockfile_incomplete",
      "build_package_unverified",
      "build_workspace_package",
    ]);
    // The patch of a reached package with no file named for it.
    expect(
      planBuildLockfile({ lockfile: BUILD_LOCKFILE, members: MEMBERS }).errors.map(
        (error) => `${error.code} ${error.subject}`,
      ),
    ).toEqual(["build_patch_missing kleur@4.1.5"]);
  });
});
