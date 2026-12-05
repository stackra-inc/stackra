/**
 * Stackra file contract:
 * Purpose: `readManifests(root, onUnreadable?)`, every member's committed `stackra.manifest.json` under the repository
 *          root (`apps/*`, `services/*`, `workers/*`, `packages/<category>/*`), in path order.
 * Boundary: reads files only; a member without a manifest (not generated yet) is skipped. Never writes. A symbolic
 *           link is never followed, neither a linked folder nor a linked manifest file, so nothing outside the root
 *           is read through one; a manifest above `MANIFEST_LIMIT` bytes is refused before it is read.
 * Runtime: node
 * Governing contract: ADR 0294 (rule R10: the committed manifest is the contract); ADR 0282 (decision 5: inspect the
 *                     manifest).
 */
import { lstatSync, readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";

import type { StackraManifest } from "@stackra/contracts";

/** The most bytes one manifest may hold; a real one is kilobytes, so anything larger is not a manifest. */
const MANIFEST_LIMIT = 5 * 1024 * 1024;

/**
 * The sub-folders of `folder`, sorted; none when it is missing or is itself a symbolic link. `Dirent.isDirectory()`
 * is false for a link, so a linked member folder is skipped too.
 */
const folders = (folder: string): string[] =>
  lstatSync(folder, { throwIfNoEntry: false })?.isDirectory()
    ? readdirSync(folder, { withFileTypes: true })
        .filter((entry) => entry.isDirectory())
        .map((entry) => join(folder, entry.name))
        // oxlint-disable-next-line unicorn/no-array-sort -- sorts an array built here, which nothing else holds; toSorted is ES2023 and the base lib is ES2022
        .sort()
    : [];

/**
 * The parsed manifest at `file`. `lstat` (not `stat`) sees a symbolic link as a link, not as the file it points to,
 * so a linked `stackra.manifest.json` is skipped like a missing one.
 *
 * @throws Error when the file is larger than `MANIFEST_LIMIT`; SyntaxError when it is not JSON.
 */
const manifestAt = (root: string, file: string): StackraManifest | undefined => {
  const stats = lstatSync(file, { throwIfNoEntry: false });
  if (stats === undefined || !stats.isFile()) return undefined;
  if (stats.size > MANIFEST_LIMIT)
    throw new Error(
      `${relative(root, file)} holds ${stats.size} bytes, more than a manifest may (${MANIFEST_LIMIT})`,
    );
  return JSON.parse(readFileSync(file, "utf8")) as StackraManifest;
};

/**
 * The manifests of the repository at `root`.
 *
 * @param root - the repository root.
 * @param onUnreadable - when given, a manifest that cannot be read is handed to it with the error and left out, and
 *                       the readable ones are still returned; without it, the first such error is thrown.
 * @throws SyntaxError when a manifest is not JSON; Error when one is larger than 5 MB (both only without
 *         `onUnreadable`).
 * @example
 * readManifests(process.cwd()).flatMap((manifest) => manifest.actions ?? []);
 */
export function readManifests(
  root: string,
  onUnreadable?: (file: string, error: Error) => void,
): StackraManifest[] {
  const manifests: StackraManifest[] = [];
  for (const member of [
    ...folders(join(root, "apps")),
    ...folders(join(root, "packages")).flatMap(folders),
    ...folders(join(root, "services")),
    ...folders(join(root, "workers")),
  ]) {
    const file = join(member, "stackra.manifest.json");
    try {
      const manifest = manifestAt(root, file);
      if (manifest !== undefined) manifests.push(manifest);
    } catch (error) {
      if (onUnreadable === undefined) throw error;
      onUnreadable(file, error as Error);
    }
  }
  return manifests;
}
