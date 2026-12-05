/**
 * Stackra file contract:
 * Purpose: `intTierReason(member)`, why a workspace member has integration tests, or `undefined` when it has none this
 *          check can see. A member has integration tests when it has an authored
 *          `src/**\/__tests__/<name>.int.test.ts(x)`; when it is a package with its own migrations
 *          (`src/node/database/migrations/*.migration.ts`: gen writes `.stackra/tests/migrations.int.test.ts`); or when
 *          it is a service that runs `@stackra/database`, `@stackra/tenancy` and `@stackra/testing` and declares a
 *          `BelongsToTenant` or `BelongsToTenantOrPlatform` model (gen writes
 *          `.stackra/tests/tenant-isolation.int.test.ts`). Ported from `intTierReason` of the template's
 *          `.github/scripts/test-tiers.mjs`, rule for rule.
 * Boundary: pure over the member's tracked files, its parsed package.json and a reader of its files; a service that
 *           has owned tables only through a package it hosts is not seen here (`stackra gen` still writes its
 *           isolation test).
 * Runtime: node
 * Governing contract: ADR 0182 (decision 1: the test tiers); ADR 0239 (decision 1: the tenant-isolation test of every
 *                     service with owned tables); the CI/CD ownership design of 2026-12-04 (STA-3278).
 */

/** An authored integration test: `<name>.int.test.ts(x)` inside a `__tests__/` folder under `src/`. */
const AUTHORED_INT_TEST = /^src\/(?:.+\/)?__tests__\/(?:.+\/)?[^/]+\.int\.test\.tsx?$/;

/** A package's own migration, which gen checks on a real Postgres (`.stackra/tests/migrations.int.test.ts`). */
const PACKAGE_MIGRATION = /^src\/node\/database\/migrations\/[^/]+\.migration\.ts$/;

/** A model file under `src/`. */
const MODEL_FILE = /^src\/(?:.+\/)?[^/]+\.model\.ts$/;

/** The `@stackra/tenancy` traits that make a model tenant-owned (gen's SCOPE_OWNER_TRAITS). */
const OWNER_TRAIT = /\bBelongsToTenant(?:OrPlatform)?\b/;

/** The packages gen needs in a service before it writes the tenant-isolation test. */
const ISOLATION_PACKAGES = ["@stackra/database", "@stackra/tenancy", "@stackra/testing"];

/** The package.json fields the rule reads. */
type Manifest = {
  readonly stackra?: { readonly tier?: unknown } | undefined;
  readonly dependencies?: Readonly<Record<string, string>> | undefined;
  readonly devDependencies?: Readonly<Record<string, string>> | undefined;
};

/**
 * A short reason the member has integration tests, for the finding, or `undefined`.
 *
 * @param member - `files`: its tracked files, relative to the member root; `manifest`: its parsed package.json;
 *                 `read(file)`: the text of one of its files.
 * @example
 * intTierReason({ files: ["src/a/__tests__/a.int.test.ts"], manifest: {}, read: () => "" });
 * // "it has src/a/__tests__/a.int.test.ts"
 */
export function intTierReason(member: {
  readonly files: readonly string[];
  readonly manifest: Manifest;
  readonly read: (file: string) => string;
}): string | undefined {
  const { files, manifest, read } = member;
  const authored = files.find((file) => AUTHORED_INT_TEST.test(file));
  if (authored !== undefined) return `it has ${authored}`;
  if (manifest.stackra?.tier !== "service") {
    const migration = files.find((file) => PACKAGE_MIGRATION.test(file));
    return migration === undefined
      ? undefined
      : `gen checks its migrations on Postgres (${migration})`;
  }
  const dependencies = { ...manifest.dependencies, ...manifest.devDependencies };
  if (!ISOLATION_PACKAGES.every((name) => name in dependencies)) return undefined;
  const owned = files.find((file) => MODEL_FILE.test(file) && OWNER_TRAIT.test(read(file)));
  return owned === undefined
    ? undefined
    : `gen writes its tenant-isolation test (${owned} is tenant-owned)`;
}
