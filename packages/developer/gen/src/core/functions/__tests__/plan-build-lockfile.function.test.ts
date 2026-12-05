/**
 * Stackra file contract:
 * Purpose: unit tests of `planBuildLockfile` (STA-3273, review H3): two members' production dependencies become one
 *          importer at their locked versions, with every package they reach through dependencies and optional
 *          dependencies (a peer-suffixed snapshot included) and nothing else (no dev dependency, no unreached
 *          package, no override or catalog); an extra package is taken at its locked version; and each refusal (no
 *          lockfile or a member missing from it, a project package, two locked versions of one package, a missing
 *          snapshot, an extra never locked) returns no document.
 * Boundary: test only; pure, the in-memory lockfile fixture.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0352; the 2026-12-04 loop 1 plan, step 10.
 */
import { describe, expect, it } from "@stackra/testing";

import { BUILD_LOCKFILE } from "#core/__tests__/fixtures/build-lockfile.fixture";
import { planBuildLockfile } from "#core/functions/plan-build-lockfile.function";

/** The proof's two members. */
const MEMBERS = ["services/catalogue", "services/channels"];

describe("planBuildLockfile", () => {
  it("keeps one importer and exactly the packages the production dependencies reach", () => {
    const lock = planBuildLockfile(BUILD_LOCKFILE, MEMBERS);
    expect(lock.errors).toEqual([]);
    expect(lock.dependencies).toEqual({
      "encore.dev": "1.58.10",
      kleur: "4.1.5",
      ms: "2.1.3",
      pg: "8.13.1",
    });
    const document = lock.document as Record<string, Record<string, unknown>>;
    expect(Object.keys(document)).toEqual([
      "lockfileVersion",
      "settings",
      "importers",
      "packages",
      "snapshots",
    ]);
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
    expect(JSON.stringify(document)).not.toContain("vitest");
  });

  it("takes an extra at its locked version", () => {
    const lock = planBuildLockfile(BUILD_LOCKFILE, ["services/catalogue"], ["pg"]);
    expect(lock.errors).toEqual([]);
    expect(lock.dependencies["pg"]).toBe("8.13.1");
  });

  it("refuses a missing lockfile or member, a project package, a conflict, a hole and an unknown extra", () => {
    expect(planBuildLockfile(undefined, MEMBERS).errors.map((error) => error.code)).toEqual([
      "build_lockfile_missing",
    ]);
    expect(planBuildLockfile(BUILD_LOCKFILE, ["services/orders"]).document).toBeUndefined();
    const broken = {
      ...BUILD_LOCKFILE,
      importers: {
        ...BUILD_LOCKFILE.importers,
        "services/catalogue": {
          dependencies: {
            kleur: { specifier: "4.1.4", version: "4.1.4" },
            "@acme/kit": { specifier: "workspace:*", version: "link:../../packages/kit" },
          },
        },
      },
    };
    const bad = planBuildLockfile(broken, MEMBERS, ["left-pad"]);
    expect(bad.document).toBeUndefined();
    expect(bad.errors.map((error) => error.code).toSorted()).toEqual([
      "build_dependency_conflict",
      "build_lockfile_extra_missing",
      "build_lockfile_incomplete",
      "build_workspace_package",
    ]);
  });
});
