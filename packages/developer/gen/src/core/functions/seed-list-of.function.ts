/**
 * Stackra file contract:
 * Purpose: `seedListOf(ir, taken)`, a service's seeders as generated code prints them, shared by the seed entry
 *          (`.stackra/entry/seed.ts`, which `stackra db seed` runs) and the seed list (`#stackra/seeders`, which the
 *          boot of `stackra dev` imports): the factory pairs `registerModelPartners` takes (the hosted packages', then
 *          its own) and one `SeederEntry` row per seeder (the hosted packages' first, in dependency order, imported from
 *          each package's `./testing` entry; then its own, in module-dependency order), with the imports they need.
 * Boundary: pure. A name already in `taken` (the caller's own locals) is imported as `Imported<Name>`, so a seeder or
 *           model never shadows the file's other imports (STA-2061). An own seeder lists the tokens its constructor
 *           takes (a seeder is not a binding, STA-1698); a hosted package's manifest records none, so its row has none.
 *           An app among the dependencies is not hosted and contributes nothing.
 * Runtime: isomorphic
 * Governing contract: ADR 0190 (profiles); ADR 0294 (decision 20: `<module>.<profile>`); STA-1698; STA-1709; STA-2061;
 *                     the loop 1 amendment of 2026-12-04 (A7, V7: one list for `stackra db seed` and the dev boot).
 */
import { factoryPairsOf } from "#core/functions/factory-pairs-of.function";
import { packageSpecifier } from "#core/functions/package-specifier.function";
import { seedersOf } from "#core/functions/seeders-of.function";
import { tokenExpression } from "#core/functions/token-expression.function";
import { topological } from "#core/functions/topological.function";
import type { ClassRef } from "#core/types/class-ref.type";
import type { MemberIR } from "#core/types/member-ir.type";
import type { SeederRow } from "#core/types/seeder-row.type";

/** The hosted packages' seeders and factory pairs, dependency packages first (STA-2061). */
function hostedSeeding(ir: MemberIR): {
  readonly rows: Omit<SeederRow, "file">[];
  readonly pairs: { readonly factory: ClassRef; readonly model: ClassRef }[];
} {
  const hosted = ir.dependencies.filter(({ manifest }) => manifest.kind !== "app");
  const owner = new Map(
    hosted.flatMap(({ package: name, manifest }) =>
      (manifest.modules ?? []).map((module) => [module.key, name] as const),
    ),
  );
  const edges = new Map(
    hosted.map(({ package: name, manifest }) => [
      name,
      (manifest.modules ?? [])
        .flatMap((module) => module.dependsOn)
        .map((key) => owner.get(key))
        .filter((target): target is string => target !== undefined && target !== name),
    ]),
  );
  const rows: Omit<SeederRow, "file">[] = [];
  const pairs: { factory: ClassRef; model: ClassRef }[] = [];
  for (const name of topological(
    hosted.map(({ package: pkg }) => pkg),
    edges,
  )) {
    const manifest = hosted.find(({ package: pkg }) => pkg === name)?.manifest;
    if (manifest === undefined) continue;
    for (const row of (manifest["seeders"] as Record<string, unknown>[] | undefined) ?? [])
      rows.push({
        key: String(row["key"]),
        module: String(row["module"]),
        profile: String(row["profile"]),
        name: String(row["class"]),
        importPath: `${name}/testing`,
      });
    for (const row of (manifest["factories"] as Record<string, unknown>[] | undefined) ?? []) {
      // A model the manifest does not list falls back to the package's `./node` entry.
      const file = (manifest.models ?? []).find((model) => model["class"] === row["model"])?.[
        "file"
      ];
      pairs.push({
        factory: { name: String(row["class"]), from: `${name}/testing` },
        model: { name: String(row["model"]), from: packageSpecifier(name, file) },
      });
    }
  }
  return { rows, pairs };
}

/**
 * The seeders and factory pairs of `ir`, printed.
 *
 * @param ir - the member read by discovery.
 * @param taken - the local names the calling file already uses; a clash is imported as `Imported<Name>`.
 * @returns the imports by specifier (name to type-only flag), the `[Factory, Model],` lines and the seeder rows
 *          (`{ key: ..., module: ..., profile: ..., type: ... },`), each without indentation; no rows means no seeder.
 * @example
 * seedListOf(serviceIr, ["bootApp"]).rows; // ['{ key: "shop.demo", module: "shop", profile: "demo", type: ShopDemoSeeder },']
 */
export function seedListOf(
  ir: MemberIR,
  taken: Iterable<string>,
): {
  readonly imports: Map<string, Map<string, boolean>>;
  readonly pairLines: readonly string[];
  readonly rows: readonly string[];
} {
  const own = seedersOf(ir);
  const hosted = hostedSeeding(ir);
  // Local names in use; a later clash is imported as `Imported<Name>` (STA-2061).
  const names = new Set(taken);
  const imports = new Map<string, Map<string, boolean>>();
  const use = (target: ClassRef): string => {
    let local = target.name;
    for (let index = 1; names.has(local); index += 1)
      local = `Imported${target.name}${index === 1 ? "" : index}`;
    names.add(local);
    imports.set(
      target.from,
      (imports.get(target.from) ?? new Map<string, boolean>()).set(
        local === target.name ? local : `${target.name} as ${local}`,
        false,
      ),
    );
    return local;
  };
  const pairs = [
    ...hosted.pairs,
    ...factoryPairsOf(ir).map((declared) => ({
      factory: { name: declared.name, from: declared.importPath },
      model: declared.partner,
    })),
  ];
  // Two factories of one model share one import of it.
  const models = new Map<string, string>();
  const pairLines = pairs.map(({ factory, model }) => {
    const key = `${model.from}#${model.name}`;
    const modelLocal = models.get(key) ?? use(model);
    models.set(key, modelLocal);
    return `[${use(factory)}, ${modelLocal}],`;
  });
  // An own seeder is not a binding, so its row lists the tokens its constructor takes (STA-1698); a hosted
  // package's manifest records no constructor tokens, so a hosted seeder's row has none.
  const seederDeps = new Map(
    ir.classes
      .filter((declared) => declared.kind === "seeder")
      .map((declared) => [declared.importPath, declared.deps]),
  );
  const rows = [...hosted.rows, ...own].map((row) => {
    const local = use({ name: row.name, from: row.importPath });
    const deps = seederDeps.get(row.importPath) ?? [];
    const tokens =
      deps.length > 0 ? `, deps: [${deps.map((dep) => tokenExpression(dep, use)).join(", ")}]` : "";
    return `{ key: ${JSON.stringify(row.key)}, module: ${JSON.stringify(row.module)}, profile: ${JSON.stringify(row.profile)}, type: ${local}${tokens} },`;
  });
  return { imports, pairLines, rows };
}
