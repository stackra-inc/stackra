/**
 * Stackra file contract:
 * Purpose: `upgradeNotesFolders(root, own?)`, where `readUpgradeNotes` looks, newest first: the copy shipped inside the
 *          `@stackra/cli` the app at `root` has installed (after an upgrade's install, the target's own notes), the
 *          copy shipped inside the running CLI, and the authored pages of a Stackra checkout (the running CLI's
 *          repository, or `root` itself when it is one), which hold the pending note too.
 * Boundary: reads package.json files and folder existence only; a folder that does not exist is left out.
 * Runtime: node
 * Governing contract: ADR 0013 (decision 5); ADR 0199 (decision 2); STA-145.
 */
import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";

import { cliPackageRoot } from "#node/functions/cli-package-root.function";
import { UPGRADE_NOTES_PATHS } from "#node/upgrade/constants/upgrade-notes-paths.constant";
import { UPGRADE_VERSION_PATTERN } from "#node/upgrade/constants/upgrade-version-pattern.constant";
import { compareUpgradeVersions } from "#node/upgrade/functions/compare-upgrade-versions.function";
import type { UpgradeNotesFolder } from "#node/upgrade/types/upgrade-notes-folder.type";

/** The version in a package folder's package.json, or undefined. */
function packageVersion(folder: string): string | undefined {
  const file = join(folder, "package.json");
  if (!existsSync(file)) return undefined;
  const { version } = JSON.parse(readFileSync(file, "utf8")) as { version?: unknown };
  return typeof version === "string" ? version : undefined;
}

/**
 * The folders that may hold upgrade notes.
 *
 * @param root - the app's workspace root.
 * @param own - the running `@stackra/cli` package folder (`cliPackageRoot()` by default).
 * @example
 * upgradeNotesFolders("/repo/acme");
 * // [{ dir: "/repo/acme/node_modules/@stackra/cli/dist/upgrade-notes", upTo: "0.37.0" }, …]
 */
export function upgradeNotesFolders(
  root: string,
  own: string = cliPackageRoot(),
): readonly UpgradeNotesFolder[] {
  const folders: UpgradeNotesFolder[] = [];
  const add = (folder: UpgradeNotesFolder) => {
    if (existsSync(folder.dir) && !folders.some(({ dir }) => resolve(dir) === resolve(folder.dir)))
      folders.push(folder);
  };
  // The repository folder first: in a Stackra checkout it is the newest source, the pending note included.
  add({ dir: join(root, UPGRADE_NOTES_PATHS.repository), upTo: undefined });
  add({ dir: join(own, "..", "..", "..", UPGRADE_NOTES_PATHS.repository), upTo: undefined });
  const installed = join(root, "node_modules", "@stackra", "cli");
  const shipped = [
    { dir: join(installed, UPGRADE_NOTES_PATHS.shipped), upTo: packageVersion(installed) },
    { dir: join(own, UPGRADE_NOTES_PATHS.shipped), upTo: packageVersion(own) },
  ].filter(
    (folder): folder is { dir: string; upTo: string } =>
      folder.upTo !== undefined && UPGRADE_VERSION_PATTERN.test(folder.upTo),
  );
  // Of the shipped copies, the newer CLI's first.
  for (const folder of shipped.toSorted((a, b) => compareUpgradeVersions(b.upTo, a.upTo)))
    add(folder);
  return folders;
}
