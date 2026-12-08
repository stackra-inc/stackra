/**
 * Stackra file contract:
 * Purpose: holds `WORKERS_DEV_CATALOGS` in step with this repository's `pnpm-workspace.yaml` (STA-3707): `wrangler`
 *          equal to the `deploy` catalog, `@electric-sql/pglite` equal to the default catalog (and to
 *          `SERVICE_CATALOGS`), and the pglite-socket pin picked for that same PGlite (`PGLITE_SOCKET_PEER`), so a bump
 *          of wrangler or PGlite here fails until the versions a Workers app gets follow it. Also checks that every
 *          `WORKERS_DEV_DEPENDENCIES` specifier names a catalog entry this table or `SERVICE_CATALOGS` knows.
 * Boundary: test only; reads the root `pnpm-workspace.yaml`.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); versions policy (catalogs, exact pins); STA-3707.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "@stackra/testing";
import { parse } from "yaml";

import { PGLITE_SOCKET_PEER } from "#node/create/constants/pglite-socket-peer.constant";
import { WORKERS_DEV_CATALOGS } from "#node/create/constants/workers-dev-catalogs.constant";
import { WORKERS_DEV_DEPENDENCIES } from "#node/create/constants/workers-dev-dependencies.constant";
import { SERVICE_CATALOGS } from "#node/constants/service-catalogs.constant";

/** The repository root, seven folders above this test. */
const core = join(import.meta.dirname, "../../../../../../../..");
const workspace = parse(readFileSync(join(core, "pnpm-workspace.yaml"), "utf8")) as {
  catalog: Record<string, string>;
  catalogs: Record<string, Record<string, string>>;
};

describe("WORKERS_DEV_CATALOGS", () => {
  it("pins wrangler at this repository's deploy catalog version", () => {
    expect(WORKERS_DEV_CATALOGS["deploy"]?.["wrangler"]).toBe(
      workspace.catalogs["deploy"]?.["wrangler"],
    );
  });

  it("pins PGlite at this repository's version, and pglite-socket for that same PGlite", () => {
    const pglite = WORKERS_DEV_CATALOGS["default"]?.["@electric-sql/pglite"];
    expect(pglite).toBe(workspace.catalog["@electric-sql/pglite"]);
    expect(pglite).toBe(SERVICE_CATALOGS["default"]?.["@electric-sql/pglite"]);
    // pglite-socket peers one exact PGlite: a PGlite bump needs a matching pglite-socket pin here first.
    expect(PGLITE_SOCKET_PEER, "pick the pglite-socket release that peers the new PGlite").toBe(
      pglite,
    );
  });

  it("knows a version for every devDependency a Workers service gets", () => {
    for (const [name, specifier] of Object.entries(WORKERS_DEV_DEPENDENCIES)) {
      const catalog = specifier.slice("catalog:".length) || "default";
      expect(specifier.startsWith("catalog:"), name).toBe(true);
      expect(
        WORKERS_DEV_CATALOGS[catalog]?.[name] ?? SERVICE_CATALOGS[catalog]?.[name],
        `${name} (${specifier})`,
      ).toBeDefined();
    }
  });
});
