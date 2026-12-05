/**
 * Stackra file contract:
 * Purpose: `importLine`, the import statement of an entry on one platform: the platform's own subpath
 *          (`@stackra/ui/react`), or the subpath the entry names in `entryPoints` (`@stackra/ui/rich-text`, STA-3297).
 * Boundary: a pure function; never translated (shown left to right).
 * Runtime: isomorphic
 * Governing contract: showcase redesign spec (2026-10-27) section 4; STA-3297 (the RichTextEditor import line).
 */
import type { Platform } from "#src/enums/platform.enum";
import type { ComponentEntry } from "#src/types/component-entry.type";

/**
 * `import { Button } from "@stackra/ui/react";` for `entry` on `platform`.
 *
 * @param entry - the package, the export and, when a platform's export sits on another subpath, `entryPoints`.
 * @param platform - the platform the line is for.
 * @returns the one import statement, with the trailing semicolon.
 * @example
 * importLine({ packageName: "@stackra/ui", exportName: "RichTextEditor", entryPoints: { react: "rich-text" } }, "react");
 * // 'import { RichTextEditor } from "@stackra/ui/rich-text";'
 */
export function importLine(
  entry: Pick<ComponentEntry, "packageName" | "exportName" | "entryPoints">,
  platform: Platform,
): string {
  // the entry's own subpath wins; otherwise the platform names the subpath (`./react`, `./native`)
  const subpath = entry.entryPoints?.[platform] ?? platform;
  return `import { ${entry.exportName} } from "${entry.packageName}/${subpath}";`;
}
