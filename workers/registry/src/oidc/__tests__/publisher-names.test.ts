/**
 * Stackra file contract:
 * Purpose: tests of the per-publisher name lists (STA-3976 F3): `publisherCovers` (exact names, `*` prefixes, the
 *          scope guard, fail-closed parsing), migration 0022 (every seeded row names its packages; the template only
 *          `@stackra/starter`; each `@figentra` product only its prefix) and the OIDC exchange refusing a trusted
 *          workflow for a name outside its list.
 * Boundary: test only; D1 is node:sqlite with the real migrations.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0453 (decision 6, as amended 2026-12-09).
 */
import { createTestRegistry, STACKRA_CLAIMS } from "#src/__tests__/fixtures/registry.fixture";
import { sqliteD1 } from "#src/__tests__/fixtures/sqlite-d1.fixture";
import type { GithubClaims } from "#src/interfaces/github-claims.interface";
import { publisherCovers } from "#src/oidc/publisher-covers";
import { RegistryStore } from "#src/store/registry-store";

/** The claims of stackra-inc/stackra-template's release workflow (migration 0018). */
const TEMPLATE_CLAIMS: GithubClaims = {
  ...STACKRA_CLAIMS,
  repository: "stackra-inc/stackra-template",
  repository_id: "1429126259",
  workflow_ref: "stackra-inc/stackra-template/.github/workflows/release.yml@refs/heads/main",
};

/** A `@figentra` publisher row with the given `names` value. */
const figentraRow = (names: string) => ({ scope: "@figentra", names });

describe("publisherCovers", () => {
  it("covers exact names and `*` prefixes inside the row's scope", () => {
    expect(publisherCovers(figentraRow('["@figentra/os-*"]'), "@figentra/os-console")).toBe(true);
    expect(publisherCovers(figentraRow('["@figentra/os-*"]'), "@figentra/pay-widget")).toBe(false);
    // A prefix never covers itself with nothing after it.
    expect(publisherCovers(figentraRow('["@figentra/os-*"]'), "@figentra/os-")).toBe(false);
    expect(publisherCovers(figentraRow('["@figentra/cli"]'), "@figentra/cli")).toBe(true);
    expect(publisherCovers(figentraRow('["@figentra/cli"]'), "@figentra/cli-extra")).toBe(false);
  });

  it("fails closed on an empty, malformed or out-of-scope list", () => {
    expect(publisherCovers(figentraRow("[]"), "@figentra/os-console")).toBe(false);
    expect(publisherCovers(figentraRow("not json"), "@figentra/os-console")).toBe(false);
    expect(publisherCovers(figentraRow('{"a":1}'), "@figentra/os-console")).toBe(false);
    expect(publisherCovers(figentraRow("[1]"), "@figentra/os-console")).toBe(false);
    expect(publisherCovers(figentraRow('["*"]'), "@figentra/os-console")).toBe(false);
    // A pattern naming another scope covers nothing, even for a name in that other scope.
    expect(publisherCovers(figentraRow('["@stackra/*"]'), "@stackra/core")).toBe(false);
  });
});

describe("migration 0022: publisher name lists", () => {
  it("gives every seeded publisher a non-empty list inside its own scope", async () => {
    const { sqlite } = sqliteD1();
    const rows = sqlite.prepare("SELECT scope, repository, names FROM publishers").all() as {
      scope: string;
      repository: string;
      names: string;
    }[];
    expect(rows.length).toBeGreaterThan(10);
    for (const row of rows) {
      const names = JSON.parse(row.names) as string[];
      expect(names.length, row.repository).toBeGreaterThan(0);
      for (const name of names) expect(name.startsWith(`${row.scope}/`), name).toBe(true);
    }
  });

  it("narrows the template to the starter and each product to its prefix", async () => {
    const { db } = sqliteD1();
    const store = new RegistryStore(db);
    const stackra = await store.publishers("@stackra");
    const template = stackra.find((row) => row.repository === "stackra-inc/stackra-template");
    const core = stackra.find((row) => row.repository === "stackra-inc/stackra");
    expect(template && publisherCovers(template, "@stackra/starter")).toBe(true);
    expect(template && publisherCovers(template, "@stackra/core")).toBe(false);
    expect(core && publisherCovers(core, "@stackra/core")).toBe(true);
    const os = (await store.publishers("@figentra")).find(
      (row) => row.repository === "figentra/os",
    );
    expect(os && publisherCovers(os, "@figentra/os-console")).toBe(true);
    expect(os && publisherCovers(os, "@figentra/billing-service-billing-contract")).toBe(false);
  });

  it("leaves a new row without names unable to publish", async () => {
    const { sqlite, db } = sqliteD1();
    sqlite.exec(
      `INSERT INTO publishers (scope, repository, repository_id, repository_owner_id, workflow, ref, environment)
       VALUES ('@figentra', 'figentra/new', '1', '314302700', '.github/workflows/release.yml', 'refs/heads/main', 'release')`,
    );
    const row = (await new RegistryStore(db).publishers("@figentra")).find(
      (candidate) => candidate.repository === "figentra/new",
    );
    expect(row?.names).toBe("[]");
    expect(row && publisherCovers(row, "@figentra/new-thing")).toBe(false);
  });
});

describe("the OIDC exchange with name lists", () => {
  it("mints a token for the template's starter and refuses it any other @stackra name", async () => {
    const registry = await createTestRegistry();
    const exchange = async (name: string) =>
      registry.request(`/-/npm/v1/oidc/token/exchange/package/${name.replace("/", "%2f")}`, {
        method: "POST",
        token: await registry.idToken(TEMPLATE_CLAIMS),
      });
    expect((await exchange("@stackra/starter")).status).toBe(201);
    const refused = await exchange("@stackra/core");
    expect(refused.status).toBe(403);
    expect(((await refused.json()) as { error: string }).error).toBe(
      "stackra-inc/stackra-template is not a trusted publisher of @stackra/core",
    );
  });
});
