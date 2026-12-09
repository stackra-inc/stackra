/**
 * Stackra file contract:
 * Purpose: the `zitadel` recipe fixture of the STA-3273 tests: a root runway document (as YAML parses it, not yet
 *          resolved) with the ops host, an `identity` stack that says `recipe: zitadel` for staging, and its Figentra
 *          Data database `zitadel-db` on the `eu-main` cluster; and `zitadelRecipeRoot(change)` to vary a copy.
 * Boundary: test data only; the domain is a placeholder and no value appears anywhere (secrets are names).
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); STA-3273.
 */

/** The root runway document of the fixture. */
const ROOT = {
  version: 3,
  project: "os",
  environments: { staging: {} },
  resources: {
    "zitadel-db": {
      kind: "postgres",
      engine: "figentra-data",
      data: {
        database: "zitadel",
        cluster: { staging: "eu-main" },
        region: "eu",
        roles: { migrator: { connectionLimit: 30 } },
        vault: { project: "figentra-os", path: "/runtime/identity/db" },
      },
    },
  },
  targets: {
    compose: {
      hosts: { ops: { ssh: "ssh-ops.figentra.com", networks: { tunnel: "ops_tunnel" } } },
      stacks: {
        identity: {
          recipe: "zitadel",
          host: "ops",
          environments: ["staging"],
          zitadel: { domain: "id.{environment}.example.com", database: "zitadel-db" },
        },
      },
    },
  },
};

/** A loosely typed copy of the fixture a test may edit. */
export type ZitadelRecipeFixture = {
  /** The whole document. */
  root: Record<string, unknown>;
  /** The `identity` stack. */
  stack: Record<string, unknown> & { zitadel: Record<string, unknown> };
  /** The `zitadel-db` resource's `data` block. */
  data: Record<string, unknown>;
};

/**
 * The fixture document, after `change` edits a deep copy of it.
 *
 * @param change - edits the copy in place (a test's variation).
 * @example
 * zitadelRecipeRoot(({ stack }) => { stack.zitadel["memory"] = "2g"; });
 */
export function zitadelRecipeRoot(
  change: (fixture: ZitadelRecipeFixture) => void = () => undefined,
): Record<string, unknown> {
  const root = structuredClone(ROOT) as unknown as Record<string, unknown>;
  const typed = root as unknown as typeof ROOT;
  change({
    root,
    stack: typed.targets.compose.stacks.identity as unknown as ZitadelRecipeFixture["stack"],
    data: typed.resources["zitadel-db"].data as unknown as Record<string, unknown>,
  });
  return root;
}
