/**
 * Stackra file contract:
 * Purpose: `compoundMembersOf`, the parts a component really has on one platform, read from its source: the
 *          upper-case keys of `export const <Name> … = Object.assign(<Root>, { … })` (a compound), none for
 *          `export function <Name>` (a plain component), or undefined when the folder declares it neither way (a
 *          HeroUI re-export, a hook). gen-api lists a registry part on a platform only when that platform has it
 *          (review M5: the native SidePanel has Header, Title, Body and Footer, not the web's Inset or Handle).
 * Boundary: reads the folder's `.tsx` files (tests left out); a pattern match over formatted source, no compiler.
 * Runtime: node
 * Governing contract: STA-3297 (the catalogue tells the truth per platform).
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

/**
 * The compound members of `name` declared in `folder`.
 *
 * @param folder - the component folder, `ui/src/<platform>/<folder>`.
 * @param name - the export, such as "SidePanel".
 * @returns the member names ("Header", "Title"); an empty set for a plain component; undefined when unknown.
 * @example
 * compoundMembersOf(".../ui/src/native/side-panel", "SidePanel"); // Set { "Header", "Title", "Body", "Footer" }
 */
export function compoundMembersOf(folder: string, name: string): ReadonlySet<string> | undefined {
  if (!existsSync(folder)) return undefined;
  const escaped = name.replaceAll(/[$]/g, String.raw`\$`);
  const compound = new RegExp(
    String.raw`export const ${escaped}\b[^=]*=\s*Object\.assign\(\s*\w+,\s*\{([\s\S]*?)\n\}\);`,
  );
  const plain = new RegExp(String.raw`export function ${escaped}\b`);
  for (const file of readdirSync(folder)
    .filter((entry) => entry.endsWith(".tsx"))
    .toSorted()) {
    const source = readFileSync(join(folder, file), "utf8");
    const body = compound.exec(source)?.[1];
    if (body !== undefined) {
      // the object's own keys sit at two spaces in formatted source; lower-case keys are functions (`toast.success`)
      return new Set([...body.matchAll(/^ {2}([A-Z]\w*)\s*[:,]/gm)].map((match) => match[1] ?? ""));
    }
    if (plain.test(source)) return new Set();
  }
  return undefined;
}
