/**
 * Stackra file contract:
 * Purpose: `runtimePackagesOf(files)`, the packages a build folder's runtime code imports by bare name (STA-3273, review
 *          R4-M4): every `import … from "<package>"`, `export … from "<package>"` and `import("<package>")` in its
 *          TypeScript and JavaScript files, each as its package name (`@scope/name` or `name`, without a subpath). The
 *          members' wiring imports the driver of each port their configuration selects, so a driver package that the
 *          production install would leave out is caught here, at export time.
 * Boundary: pure; a text scan, not a parse. Test files (`__tests__/`, `*.test.*`, `*.spec.*`) are skipped. Relative
 *           and absolute paths, `node:` built-ins, the `#` import aliases and the engine's own `encore.dev` modules are
 *           not packages to install, and are left out.
 * Runtime: isomorphic
 * Governing contract: the 2026-12-04 loop 1 plan, step 10; STA-3273.
 */
import type { GeneratedFile } from "#core/types/generated-file.type";

/** A static import or re-export, or a dynamic import, of a quoted specifier. */
const IMPORT = /(?:\bfrom\s*|\bimport\s*\(\s*|\bimport\s+)["']([^"'\n]+)["']/g;

/** A file whose imports run: TypeScript or JavaScript, not a declaration file. */
const CODE = /\.(?:[cm]?[jt]sx?)$/;

/** A test file: its imports never run in the image. */
const TEST = /(?:^|\/)__tests__\/|\.(?:test|spec)\.[cm]?[jt]sx?$/;

/**
 * The package names `files` import, sorted.
 *
 * @param files - the build folder's files.
 * @example
 * runtimePackagesOf([{ path: "services/a/api.ts", content: 'import { x } from "@stackra/queue/node";' }]);
 * // ["@stackra/queue"]
 */
export function runtimePackagesOf(files: readonly GeneratedFile[]): string[] {
  const names = new Set<string>();
  for (const file of files) {
    if (!CODE.test(file.path) || file.path.endsWith(".d.ts") || TEST.test(file.path)) continue;
    for (const [, specifier = ""] of file.content.matchAll(IMPORT)) {
      if (/^(?:[./#]|node:|encore\.dev)/.test(specifier)) continue;
      const parts = specifier.split("/");
      names.add(specifier.startsWith("@") ? parts.slice(0, 2).join("/") : (parts[0] ?? specifier));
    }
  }
  // oxlint-disable-next-line unicorn/no-array-sort -- sorts a copy made here, which nothing else holds
  return [...names].sort();
}
