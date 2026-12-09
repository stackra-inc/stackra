/**
 * Stackra file contract:
 * Purpose: `manifestsOf(root, member?)`, the committed manifests a reading tool works on: every member's, or the one
 *          member's a call names (by key, package name or folder), leaving out a member with no manifest yet.
 * Boundary: reads the member folders only (`readMembers`); an unknown member is the `CommandError` of
 *           `resolveToolMember`, which lists the members.
 * Runtime: node
 * Governing contract: ADR 0282 (decision 5: read the committed manifests); STA-2873.
 */
import type { StackraManifest } from "@stackra/contracts";

import { readMembers } from "#node/functions/read-members.function";
import { resolveToolMember } from "#node/functions/resolve-tool-member.function";

/**
 * The manifests of every member, or of the one `member` names.
 *
 * @param root - the repository root.
 * @param member - a member key, package name or folder; every member when absent.
 * @example
 * manifestsOf("/repo", "commerce").map((manifest) => manifest.member); // ["commerce"]
 */
export function manifestsOf(root: string, member?: string): StackraManifest[] {
  const members = member === undefined ? readMembers(root) : [resolveToolMember(root, member)];
  return members.flatMap((found) => (found.manifest === undefined ? [] : [found.manifest]));
}
