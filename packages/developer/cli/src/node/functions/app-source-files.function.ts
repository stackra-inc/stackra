/**
 * Stackra file contract:
 * Purpose: `appSourceFiles(root)`, the app code of a Stackra app: every JavaScript and TypeScript source file under its
 *          `apps/` and `services/` folders, as repository-relative paths in a stable order. Tests, generated output,
 *          build output and dependencies are left out, since the no-bypass rule is about the code that ships.
 * Boundary: reads the folder tree only and never follows a symbolic link, so a linked `node_modules` or a link out of
 *           the checkout is never walked. A missing `apps/` or `services/` folder is simply empty.
 * Runtime: node
 * Governing contract: ADR 0282 (decision 3); ADR 0022 (test placement: tests live in `__tests__/`); STA-3633 (S10).
 */
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";

/** The top-level folders that hold app code in an app made by `stackra create`. */
const APP_FOLDERS = ["apps", "services"] as const;

/** Folders never walked: dependencies, generated and built output, caches and tests. */
const SKIPPED_FOLDERS = new Set([
  "node_modules",
  "dist",
  "build",
  "coverage",
  ".stackra",
  ".turbo",
  ".expo",
  ".wrangler",
  ".encore",
  "__tests__",
  "__mocks__",
]);

/** The source files the rule reads. */
const SOURCE = /\.(?:[cm]?[jt]s|[jt]sx)$/;

/** A test or type declaration file, which ships no runtime import. */
const NOT_SHIPPED = /\.(?:test|spec)\.[cm]?[jt]sx?$|\.d\.[cm]?ts$/;

/**
 * The app's source files, repository-relative with `/` separators, sorted.
 *
 * @param root - the workspace root.
 * @example
 * appSourceFiles("/work/acme"); // ["apps/web/src/main.tsx", "services/orders/src/modules/orders/order.model.ts"]
 */
export function appSourceFiles(root: string): string[] {
  const files: string[] = [];
  const walk = (relative: string): void => {
    for (const entry of readdirSync(join(root, relative), { withFileTypes: true })) {
      const path = `${relative}/${entry.name}`;
      if (entry.isDirectory()) {
        if (!SKIPPED_FOLDERS.has(entry.name)) walk(path);
      } else if (entry.isFile() && SOURCE.test(entry.name) && !NOT_SHIPPED.test(entry.name)) {
        files.push(path);
      }
    }
  };
  for (const folder of APP_FOLDERS) if (existsSync(join(root, folder))) walk(folder);
  // oxlint-disable-next-line unicorn/no-array-sort -- sorts an array built here, which nothing else holds; toSorted is ES2023 and the base lib is ES2022
  return files.sort();
}
