/**
 * Stackra file contract:
 * Purpose: `checkForeignStatus(context)`: a PR may move another spec's `**Status**` line only when one of its commits'
 *          `Refs:` names that spec's key, so a spec's stage never changes as a side effect of unrelated work. The own
 *          spec and a newly added spec are exempt.
 * Boundary: pure.
 * Runtime: isomorphic
 * Governing contract: ADR 0120; STA-2941 (ported from Figentra Flow 0.11.0).
 */
import { isOwnSpec } from "#core/functions/is-own-spec.function";
import { refsKeys } from "#core/functions/refs-keys.function";
import { statusLine } from "#core/functions/status-line.function";
import type { KeyScheme } from "#core/types/key-scheme.type";

/**
 * The status moves that no `Refs:` trailer allows.
 *
 * @param context - the folder, its spec.md at the merge base and now, the branch, the commits and the key scheme.
 * @returns one problem when the status moved without a `Refs:`.
 * @example
 * checkForeignStatus({ folder: "sta-9-x", before, after, branch: "figentra/sta-12-y", commits: [], keys }); // [...]
 */
export function checkForeignStatus(context: {
  readonly folder: string;
  readonly before: string;
  readonly after: string;
  readonly branch: string;
  readonly commits: readonly string[];
  readonly keys: KeyScheme;
}): string[] {
  const { folder, before, after, branch, commits, keys } = context;
  if (isOwnSpec(folder, branch, keys) || !before) return [];
  const [was, now] = [statusLine(before), statusLine(after)];
  if (was === now) return [];
  const key = keys.folderKey(folder);
  if (key && refsKeys(commits, keys).has(key)) return [];
  return [
    `${folder}: this PR changes another spec's Status line (\`${was || "(none)"}\` → \`${now || "(none)"}\`), but no commit has \`Refs: ${key ? keys.display(key) : "<its key>"}\``,
  ];
}
