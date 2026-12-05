/**
 * Stackra file contract:
 * Purpose: `shellDev(options)`, the Vite plugin that runs this shell from source for an app's local run (a checkout of
 *          this line, `stackra dev --surface <surface> --os <checkout>`): with `STACKRA_DEV_SURFACE` naming a
 *          `DevSurface` descriptor, the dev server may read the app's files, keeps one copy of every shared module (the
 *          app's bundles import them from the shell, as the import map does in production), and writes into the page
 *          the startup record the edge would write, with the bundle entries (served from source with hot reload), the
 *          local API base and, for a landing site, the seed page document.
 * Boundary: serve only; without the variable the shell runs on its own (a local record, no bundles). Reads the
 *           descriptor and the seed document; writes nothing.
 * Runtime: node
 * Governing contract: ADR 0436 (decision 6, amendment of 2026-12-04); ADR 0437 (decision 3: the startup record);
 *                     ADR 0440 (decision 3).
 */
import { existsSync, readdirSync, readFileSync, realpathSync } from "node:fs";
import { dirname, join } from "node:path";

import type { Plugin } from "vite";

import type { DevSurface } from "#src/types/dev-surface.type";
import type { SharedModule } from "#src/types/shared-module.type";

/** The package a bare specifier names: `@stackra/ui/react` is `@stackra/ui`, `react/jsx-runtime` is `react`. */
const packageOf = (specifier: string): string =>
  specifier
    .split("/")
    .slice(0, specifier.startsWith("@") ? 2 : 1)
    .join("/");

/** The real folders of the shell's `@stackra/*` packages: linked to a framework checkout, they sit outside the shell. */
function linkedPackages(): string[] {
  const scope = join(process.cwd(), "node_modules", "@stackra");
  return existsSync(scope) ? readdirSync(scope).map((name) => realpathSync(join(scope, name))) : [];
}

/** JSON for an inline `<script>`: `<` is escaped so the text cannot close the element. */
const inline = (value: unknown): string => JSON.stringify(value).replaceAll("<", "\\u003c");

/**
 * The shell's local-run mode.
 *
 * @param options.surface - the surface this shell serves.
 * @param options.shared - the shared dependencies, kept as one copy.
 * @param options.descriptor - the descriptor file; `STACKRA_DEV_SURFACE` when absent.
 * @example
 * plugins: [react(), shellDev({ surface: "console", shared: SHARED_MODULES })]
 */
export function shellDev(options: {
  readonly surface: string;
  readonly shared: readonly SharedModule[];
  readonly descriptor?: string | undefined;
}): Plugin {
  const file = options.descriptor ?? process.env["STACKRA_DEV_SURFACE"];
  const run =
    file === undefined || file === ""
      ? undefined
      : (JSON.parse(readFileSync(file, "utf8")) as DevSurface);
  if (run !== undefined && run.surface !== options.surface)
    throw new Error(
      `${file} is the ${run.surface} surface's; this shell serves ${options.surface}`,
    );
  return {
    name: "stackra:shell-dev",
    apply: "serve",
    config: () =>
      run === undefined
        ? {}
        : {
            resolve: {
              dedupe: [...new Set(options.shared.map((module) => packageOf(module.specifier)))],
            },
            server: {
              fs: {
                allow: [
                  process.cwd(),
                  run.root,
                  ...run.entries.map((entry) => dirname(entry)),
                  ...linkedPackages(),
                ],
              },
            },
          },
    transformIndexHtml() {
      if (run === undefined) return [];
      const locales = run.locales ?? { default: "en", enabled: ["en"] };
      const record = {
        product: run.product,
        surface: run.surface,
        locales,
        bundles: run.entries.map((entry) => `/@fs${entry}`),
        ...(run.preset === undefined ? {} : { preset: run.preset }),
        // The local API, so the bundles call the services `stackra dev` started (a static page carries it the same way).
        ...(run.api === undefined ? {} : { api: run.api }),
      };
      const tags = [
        {
          tag: "script",
          attrs: { type: "application/json", id: "stackra-startup" },
          children: inline(record),
          injectTo: "head" as const,
        },
      ];
      if (run.document !== undefined)
        tags.push({
          tag: "script",
          attrs: { type: "application/json", id: "stackra-document" },
          children: inline(JSON.parse(readFileSync(run.document, "utf8"))),
          injectTo: "head" as const,
        });
      return tags;
    },
  };
}
