/**
 * Stackra file contract:
 * Purpose: `appLicence(root)`, the licence an app chose when `stackra create` made it: the `license` field of the
 *          workspace root's `package.json` (`UNLICENSED`, `MIT` or `ISC`), so a package `stackra new` adds to the app
 *          states the same licence as the app, and carries the root LICENSE only when the app has one.
 * Boundary: reads the root `package.json` only; writes nothing. A missing or unreadable file, or a `license` that is
 *           not a non-empty string, is undefined: the caller keeps its own default.
 * Runtime: node
 * Governing contract: ADR 0195 (decision 7: licences by member); ADR 0349 (decision 4: a product package is
 *                     UNLICENSED until its product decides); ADR 0515 (a created app is a product repository).
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

/**
 * The root `package.json`'s `license`, or undefined when it states none.
 *
 * @param root - the workspace root.
 * @example
 * appLicence("/apps/shop"); // "MIT" for an app made with `stackra create shop --license MIT`
 */
export function appLicence(root: string): string | undefined {
  const path = join(root, "package.json");
  if (!existsSync(path)) return undefined;
  try {
    const { license } = JSON.parse(readFileSync(path, "utf8")) as { license?: unknown };
    return typeof license === "string" && license.trim() !== "" ? license.trim() : undefined;
  } catch {
    // A root package.json that does not parse is `validate`'s finding; the caller keeps its default licence.
    return undefined;
  }
}
