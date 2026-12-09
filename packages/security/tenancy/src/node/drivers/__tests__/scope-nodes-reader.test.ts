/**
 * Stackra file contract:
 * Purpose: proves `scope.scope_nodes` is a platform table with one reader outside its owner (ADR 0239, amendment of
 *          2026-11-07, item 2 and its allowed system readers): no source file under `packages/` names the table, its
 *          model, its service or its Postgres driver, except the scope package that owns it, `CallIsolationDriver`,
 *          the audit's `PLATFORM_TABLES` row, which names it with its reason and reads nothing, and the tenant
 *          directory's files (ADR 0541, decision 2), which name only the scope package's own service;
 *          the `ScopeTree` port, which that driver reads through, has exactly the readers the amendment names, so a new
 *          one fails here until the ADR names it; and no file in an `actions/`, `queries/` or `listeners/` folder names
 *          the port, except the one exception the amendment names.
 * Boundary: test only; reads the repository's `packages/` sources with node:fs (no `node_modules`, `dist`, `.stackra`,
 *           `.cache`, `__tests__` or `*.test.*` file), never a database.
 * Runtime: node (vitest)
 * Governing contract: ADR 0239 (amendment of 2026-11-07); ADR 0541 (decision 2); ADR 0327 (decision 8); ADR 0022
 *                     (test placement).
 */
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "@stackra/testing";

const REPO = fileURLToPath(new URL("../../../../../../../", import.meta.url));
const PACKAGES = join(REPO, "packages");
const OWNER = "packages/security/scope/";
const DRIVER = "packages/security/tenancy/src/node/drivers/call-isolation.driver.ts";
/** The audit's platform list, which names the table with its reason and reads nothing (ADR 0239 amendment, item 2). */
const AUDIT = "packages/data/database/src/testing/constants/platform-tables.constant.ts";
/**
 * The tenant directory's files (ADR 0541, decision 2; STA-2796): creating a tenant adds its scope node and its
 * directory row in one transaction, and placing a tenant reads its node, both through @stackra/scope's own
 * `ScopeNodeService` in the caller's transaction, so the scope package still writes the table; `tenantLabelOf` names
 * the service only in its docblock (the label it makes is one the service never refuses). None names the table, its
 * model or its Postgres driver.
 */
const DIRECTORY = [
  "packages/security/tenancy/src/core/functions/tenant-label-of.function.ts",
  "packages/security/tenancy/src/node/services/placed-tenant.service.ts",
  "packages/security/tenancy/src/node/services/tenant-registry.service.ts",
];
/** The table, its model and its Postgres driver: what nothing outside the owner names but the driver and the audit. */
const TABLE_ITSELF = /\bscope_nodes\b|\bScopeNodeModel\b|\bPostgresScopeTreeDriver\b/;
// `.cache` holds generated output (gen's golden cache), not source; another package's test rewrites it while this
// scan runs, so reading it raced (ENOENT) under parallel turbo runs.
const SKIPPED = new Set(["node_modules", "dist", ".stackra", "__tests__", ".turbo", ".cache"]);
const SOURCE = /\.(?:ts|tsx|mts|mjs|sql)$/;
const TABLE = /\bscope_nodes\b|\bScopeNodeModel\b|\bScopeNodeService\b|\bPostgresScopeTreeDriver\b/;
const PORT = /\bScopeTree\b/;

/** The bootstrap-operator action, the amendment's one named exception to "never in an action" (TODO in the ADR). */
const EXCEPTION = "packages/security/identity/src/node/actions/bootstrap-operator.action.ts";
const CALL_UNIT = /\/(?:actions|queries|listeners)\//;

/**
 * The isolation driver and the allowed system readers of the `ScopeTree` port outside the owner (the amendment's
 * table), plus three files that came to name the port with STA-2810 and are listed here so the check stays exact:
 * gen's two files name it only to bind its `postgres` driver in generated wiring and read no node; `seedDevOwner`
 * reads one node, the scope root by its path, in the dev-only boot step that seeds the dev user's owner grant. None
 * reads a tenant's nodes or skips the port. ADR 0239's table lists all three (rows reviewed 2026-12-04, STA-3274), and
 * `resolveCallerScope`, which hands the port to the scope package's `resolveRequestScope` (row added 2026-12-05), and
 * the tenant standing check's two files, which find the call's tenant for its standing (rows added 2026-12-07).
 */
const PORT_CONSUMERS = [
  "packages/developer/gen/src/core/constants/gen-reached-ports.constant.ts",
  "packages/developer/gen/src/core/functions/system-driver-defaults.function.ts",
  "packages/security/iam/src/core/drivers/iam-access-control.driver.ts",
  "packages/security/iam/src/core/functions/seed-dev-owner.function.ts",
  // the durable role grants store checks the node a grant names (STA-2796, ADR 0239's row of 2026-12-09)
  "packages/security/iam/src/node/drivers/postgres-role-grants.driver.ts",
  EXCEPTION,
  "packages/runtime/app/src/server/functions/resolve-caller-scope.function.ts",
  "packages/security/tenancy/src/core/drivers/region-guard.driver.ts",
  "packages/security/tenancy/src/core/drivers/tenancy-cron-scopes.driver.ts",
  "packages/security/tenancy/src/core/drivers/tenant-placement-connection-resolver.driver.ts",
  "packages/security/tenancy/src/core/drivers/tenant-scope-ownership.driver.ts",
  "packages/security/tenancy/src/core/drivers/tenant-scope-resolver.driver.ts",
  "packages/security/tenancy/src/core/functions/tenant-of.function.ts",
  // the tenant standing check (STA-3545, ADR 0239's rows of 2026-12-07)
  "packages/security/tenancy/src/core/drivers/tenant-standing-check.driver.ts",
  "packages/security/tenancy/src/core/functions/check-tenant-standing.function.ts",
  DRIVER,
];

/** Every source file below `dir`, as a path relative to the repository root. */
function sourcesOf(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    if (SKIPPED.has(entry.name)) return [];
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return sourcesOf(path);
    return SOURCE.test(entry.name) && !entry.name.includes(".test.") ? [relative(REPO, path)] : [];
  });
}

/** The files outside the owner whose text matches `pattern`. */
function namingFiles(files: readonly string[], pattern: RegExp): string[] {
  return files
    .filter(
      (file) => !file.startsWith(OWNER) && pattern.test(readFileSync(join(REPO, file), "utf8")),
    )
    .sort();
}

describe("scope.scope_nodes readers", () => {
  const files = sourcesOf(PACKAGES);

  it("scans the packages", () => {
    expect(files.length).toBeGreaterThan(1000);
    expect(files).toContain(DRIVER);
  });

  it("is named outside its package only by the isolation driver, the audit and the tenant directory", () => {
    expect(namingFiles(files, TABLE)).toEqual([AUDIT, DRIVER, ...DIRECTORY].sort());
  });

  it("is reached by the tenant directory only through the scope package's own service", () => {
    expect(namingFiles(DIRECTORY, TABLE_ITSELF)).toEqual([]);
  });

  it("is read through the ScopeTree port only by the consumers the ADR names", () => {
    expect(namingFiles(files, PORT)).toEqual([...PORT_CONSUMERS].sort());
  });

  it("is never taken by an action, a query or a listener, except the named exception", () => {
    const units = files.filter(
      (file) => CALL_UNIT.test(file) && PORT.test(readFileSync(join(REPO, file), "utf8")),
    );
    expect(units).toEqual([EXCEPTION]);
  });
});
