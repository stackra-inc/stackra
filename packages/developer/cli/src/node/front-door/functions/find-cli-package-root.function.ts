/**
 * Stackra file contract:
 * Purpose: `findCliPackageRoot()`, the folder of the `@stackra/cli` package this code runs from, or undefined when it
 *          cannot be found (a broken or unusual install). `isStackraBin` uses it to know a tool is a file of this very
 *          CLI. Named apart from `#node/functions/cli-package-root.function`'s `cliPackageRoot` (which throws), so the
 *          generated `.stackra/entry/node.ts` exports both without a TS2300 duplicate (STA-1605).
 * Boundary: reads `package.json` files only (`ownPackageRoot`); never throws.
 * Runtime: node
 * Governing contract: front-door review of 2026-12-04 (M1, L9).
 */
import { ownPackageRoot } from "#node/front-door/functions/own-package-root.function";

/**
 * This CLI's package folder, or undefined.
 *
 * @example
 * findCliPackageRoot(); // "/app/node_modules/.pnpm/@stackra+cli@0.34.0/node_modules/@stackra/cli"
 */
export function findCliPackageRoot(): string | undefined {
  try {
    return ownPackageRoot(import.meta.url);
  } catch {
    // No `@stackra/cli` package.json above this file: the real-path check simply has one clue fewer.
    return undefined;
  }
}
