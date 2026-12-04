/**
 * Stackra file contract:
 * Purpose: `shellBuild(options)`, the Vite plugin that makes this app a shell line release: every shared dependency
 *          becomes its own entry (a module that re-exports it, so the shell and every product bundle share one copy),
 *          and the build writes `dist/shell.json` (surface, line, version, entry, stylesheets, import map) and
 *          `dist/import-map.json` (the map alone, which the shell compatibility gate and `stackra.bundleConfig` read). It
 *          refuses output in which a chunk requires a shared dependency at runtime, which no browser can run.
 * Boundary: build only. Paths are relative to `dist/`: an edge deploy uploads `dist/` under
 *           `<origin>/shells/<surface>/<major>/<version>/` and writes the HTML from `shell.json` (import map, startup
 *           record, modulepreload links), and a static surface's build writes its `index.html` from the same file, so
 *           the built `index.html` serves local previews only.
 * Runtime: node
 * Governing contract: ADR 0436 (decisions 4 and 7, amendment of 2026-12-04); ADR 0437 (decision 2.5); ADR 0481
 *                     (decision 2).
 */
import type { Plugin } from "vite";

import type { SharedModule } from "#src/types/shared-module.type";
import type { ShellManifest } from "#src/types/shell-manifest.type";

/** The id prefix of a shared entry. */
const SHARED = "virtual:shell-shared/";

/** The input name of the shell's own entry. */
const MAIN = "main";

/** The entry name of a shared specifier: `shared/stackra_ui_react`. */
const entryName = (specifier: string): string =>
  `shared/${specifier.replaceAll(/[@/]/g, "_").replace(/^_/, "")}`;

/**
 * The shell build.
 *
 * @param options.surface - the surface the shell serves, `console`.
 * @param options.version - the package version; its major is the line.
 * @param options.shared - the shared dependencies.
 * @example
 * export default defineConfig({ plugins: [react(), shellBuild({ surface: "console", version, shared: SHARED_MODULES })] });
 */
export function shellBuild(options: {
  readonly surface: string;
  readonly version: string;
  readonly shared: readonly SharedModule[];
}): Plugin {
  const bySpecifier = new Map(options.shared.map((module) => [module.specifier, module]));
  return {
    name: "stackra:shell-build",
    apply: "build",
    config: () => ({
      base: "./",
      build: {
        manifest: false,
        rolldownOptions: {
          input: {
            [MAIN]: "index.html",
            ...Object.fromEntries(
              options.shared.map((module) => [
                entryName(module.specifier),
                `${SHARED}${module.specifier}`,
              ]),
            ),
          },
          // The shared entries keep every export: product bundles import them by name.
          preserveEntrySignatures: "strict",
          output: {
            entryFileNames: "assets/[name].[hash].js",
            chunkFileNames: "assets/chunks/[name].[hash].js",
            assetFileNames: "assets/[name].[hash][extname]",
          },
        },
      },
    }),
    resolveId: (id) => (id.startsWith(SHARED) ? `\0${id}` : null),
    load(id) {
      if (!id.startsWith(`\0${SHARED}`)) return null;
      const module = bySpecifier.get(id.slice(SHARED.length + 1));
      if (module === undefined) return null;
      const from = JSON.stringify(module.specifier);
      return `export * from ${from};\n${module.default === true ? `export { default } from ${from};\n` : ""}`;
    },
    generateBundle(_, bundle) {
      const imports: Record<string, string> = {};
      let entry: string | undefined;
      const css: string[] = [];
      for (const chunk of Object.values(bundle)) {
        if (chunk.type !== "chunk" || !chunk.isEntry) continue;
        const facade = chunk.facadeModuleId ?? "";
        if (facade.startsWith(`\0${SHARED}`))
          imports[facade.slice(SHARED.length + 1)] = chunk.fileName;
        else if (chunk.name === MAIN || entry === undefined) {
          entry = chunk.fileName;
          css.push(...(chunk.viteMetadata?.importedCss ?? []));
        }
      }
      // A CommonJS module bundled with a runtime `require` of a shared dependency (rolldown's require shim) throws in
      // the browser, which has no `require`, and blanks every bundle: an earlier shell shipped the react-dom that
      // @stackra/ui inlined before 0.4.0 that way. Refuse the build instead.
      const chunks = Object.values(bundle).flatMap((chunk) =>
        chunk.type === "chunk" ? [chunk] : [],
      );
      if (chunks.some((chunk) => chunk.code.includes("Calling `require`"))) {
        const specifiers = options.shared.map((module) =>
          module.specifier.replaceAll(/[.*+?^${}()|[\]\\/]/g, "\\$&"),
        );
        const call = new RegExp(`\\(\`(${specifiers.join("|")})\`\\)`);
        const requiring = chunks.filter((chunk) => call.test(chunk.code));
        if (requiring.length > 0)
          return this.error(
            `${requiring.map((chunk) => `${chunk.fileName} requires ${call.exec(chunk.code)?.[1] ?? ""}`).join(", ")} at runtime; bundle that dependency as ESM`,
          );
      }
      const missing = options.shared.filter((module) => imports[module.specifier] === undefined);
      if (entry === undefined || missing.length > 0)
        return this.error(
          `The shell build lost ${entry === undefined ? "its entry" : missing.map((module) => module.specifier).join(", ")}`,
        );
      const ordered = Object.fromEntries(
        options.shared.map((module) => [module.specifier, imports[module.specifier] as string]),
      );
      const manifest: ShellManifest = {
        surface: options.surface,
        line: options.version.split(".")[0] ?? "",
        version: options.version,
        entry,
        css,
        // In the order of `shared`, not the bundle's, so the release reads and diffs the same every build.
        importMap: { imports: ordered },
      };
      this.emitFile({
        type: "asset",
        fileName: "shell.json",
        source: `${JSON.stringify(manifest, null, 2)}\n`,
      });
      this.emitFile({
        type: "asset",
        fileName: "import-map.json",
        source: `${JSON.stringify({ imports: ordered }, null, 2)}\n`,
      });
    },
  };
}
