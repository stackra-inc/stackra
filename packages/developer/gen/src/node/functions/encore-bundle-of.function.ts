/**
 * Stackra file contract:
 * Purpose: `encoreBundleOf(root)`, the member keys the engine bundles into the image of the service at `root` (STA-3273,
 *          round 6): the engine builds every member of a host app into each image, so for a member of a host app
 *          (`encoreHostOf`) it is every host-app member (`encoreHostMembers`, by path), and for a standalone service
 *          only itself. Gen writes it into the service's server entry as `createApp`'s `bundle`, so
 *          `checkHostedServices` can refuse a `STACKRA_HOSTED_SERVICES` that names anything else (an adopted engine
 *          service name, a typo) before the process boots.
 * Boundary: reads only the folders `encoreHostOf` and `encoreHostMembers` read. A key is the folder's key
 *           (`folderKey`), as the probe rule and the build facts name members. Undefined for a folder that is not a
 *           runtime service member (`isEncoreMember`).
 * Runtime: node
 * Governing contract: ADR 0091 (amendment of 2026-12-05: several services in one Encore app); STA-3273 (review R4-H1
 *                     and R4-M1).
 */
import { basename, resolve } from "node:path";

import { folderKey } from "#core/functions/folder-key.function";
import { encoreHostMembers } from "#node/functions/encore-host-members.function";
import { encoreHostOf } from "#node/functions/encore-host-of.function";
import { isEncoreMember } from "#node/functions/is-encore-member.function";
import { repositoryRootOf } from "#node/functions/repository-root-of.function";

/**
 * The member keys bundled with the service at `root`, sorted.
 *
 * @param root - the service member's folder.
 * @example
 * encoreBundleOf("/repo/services/academy/sales"); // ["sales", "stock"]
 */
export function encoreBundleOf(root: string): readonly string[] | undefined {
  const member = resolve(root);
  if (!isEncoreMember(member)) return undefined;
  const host = encoreHostOf(member, repositoryRootOf(member));
  const folders = host === undefined ? [member] : encoreHostMembers(host);
  // oxlint-disable-next-line unicorn/no-array-sort -- sorts an array built here, which nothing else holds; toSorted is ES2023 and the base lib is ES2022
  return [...new Set(folders.map((folder) => folderKey(basename(folder))))].sort();
}
