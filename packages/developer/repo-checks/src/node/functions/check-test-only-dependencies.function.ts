/**
 * Stackra file contract:
 * Purpose: `checkTestOnlyDependencies(member, sources)`, the `test-only-dependency` rule (STA-3936): a published
 *          package (`packages/<category>/<name>`) lists a `@stackra/*` package in `dependencies` that only its tests
 *          import. Every user of the package installs that dependency for nothing; it belongs in `devDependencies`.
 * Boundary: pure: reads the manifest and the source texts it is handed, never the disk. A dependency counts as used
 *           when any non-test source imports it or one of its entries (`@stackra/x`, `@stackra/x/node`), statically,
 *           dynamically or type-only (a type in the published `.d.ts` needs it too): `src/**`, `stackra.config.ts`
 *           (gen reads the member definition), `config/**`, `plugin/**`, and gen's `.stackra/**` output when gen has
 *           run (generated wiring and entries may import a package `src/` never does); gen's test setup and configs
 *           (`.stackra/vitest.*`, `.stackra/e2e/`, `.stackra/tests/`) count as tests. A dependency no source imports
 *           at all is knip's (unused dependency), not this rule's. Services and apps are deployables nobody installs
 *           as a dependency, so they are not held to it.
 * Runtime: node
 * Governing contract: ADR 0003 (amendment of 2026-12-09); ADR 0022 (test placement); STA-3936.
 */
import { TEST_FILE_PATTERN } from "#node/constants/test-file-pattern.constant";

/** Import specifiers: `from "…"`, `import "…"`, `import("…")`, `export … from "…"` and the vitest module helpers. */
const IMPORT_SPECIFIER =
  /(?:\bfrom\s*|^\s*import\s+|\bimport\s*\(\s*|\bvi\.(?:mock|doMock|importActual)\(\s*)["']([^"'\n]+)["']/gm;

/** gen's output that only tests load: the vitest setup and configs, the e2e harness and the generated tests. */
const GENERATED_TEST = /\/\.stackra\/(?:vitest\.|e2e\/|tests\/)/;

/** The package a specifier names: `@scope/name` of `@scope/name/entry/...`, else the first segment. */
function packageOf(specifier: string): string {
  const parts = specifier.split("/");
  return specifier.startsWith("@") ? parts.slice(0, 2).join("/") : (parts[0] ?? specifier);
}

/** A source of the member: its path from the repository root and its text. */
interface MemberSource {
  /** The file's path from the repository root (`packages/data/search/src/x.ts`). */
  readonly path: string;
  /** The file's whole text, which the import specifiers are read from. */
  readonly text: string;
}

/**
 * The `@stackra/*` dependencies of a package that only its tests import.
 *
 * @param member - the member's folder and the `dependencies` of its package.json.
 * @param sources - the member's TypeScript sources, tests included, and gen's output when it exists.
 * @returns one finding per test-only dependency; none for a member outside `packages/`.
 * @example
 * checkTestOnlyDependencies(
 *   { dir: "packages/data/search", dependencies: { "@stackra/tenancy": "workspace:*" } },
 *   [{ path: "packages/data/search/src/node/__tests__/x.test.ts", text: 'import "@stackra/tenancy";' }],
 * ); // ["packages/data/search: @stackra/tenancy is in dependencies but only tests import it; ..."]
 */
export function checkTestOnlyDependencies(
  member: { readonly dir: string; readonly dependencies?: Readonly<Record<string, string>> },
  sources: readonly MemberSource[],
): string[] {
  if (!member.dir.startsWith("packages/")) return [];
  const listed = Object.keys(member.dependencies ?? {}).filter((name) =>
    name.startsWith("@stackra/"),
  );
  if (listed.length === 0) return [];
  const production = new Set<string>();
  const tests = new Set<string>();
  for (const { path, text } of sources) {
    const isTest =
      TEST_FILE_PATTERN.test(path) || path.includes("/__tests__/") || GENERATED_TEST.test(path);
    const into = isTest ? tests : production;
    for (const [, specifier] of text.matchAll(IMPORT_SPECIFIER))
      if (specifier !== undefined) into.add(packageOf(specifier));
  }
  return listed
    .filter((name) => !production.has(name) && tests.has(name))
    .map(
      (name) =>
        `${member.dir}: ${name} is in dependencies but only tests import it; move it to devDependencies, so users of the package do not install it (STA-3936)`,
    );
}
