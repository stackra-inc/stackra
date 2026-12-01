/**
 * Stackra file contract:
 * Purpose: `specDir(options)`, the repository-relative spec folder of a branch or key: its existing `<key>-*` folder,
 *          else one named from `slug`. A branch with no key falls back to the one folder whose slug is the branch's last
 *          segment (`feature/cancel-order` → `<key>-cancel-order`, FR-31). A refusal names the flag that settles it.
 * Boundary: reads the specs folder's listing and `.agents/agents.yaml` (unless `config` is given); writes nothing.
 * Runtime: node
 * Governing contract: ADR 0120 (decision 1); STA-1945 (FR-31); ADR 0362 (the plan-gate hook calls it);
 *                     STA-2941 (ported from Figentra Flow 0.11.0).
 */
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";

import { loadAgentsConfig } from "#node/functions/load-agents-config.function";
import type { AgentsConfig } from "#node/types/agents-config.type";

/**
 * The folder, or why there is none.
 *
 * @param options - the root, and the branch, an explicit key or the slug for a new folder.
 * @returns `{ dir }`, or `{ error, fix? }`.
 * @example
 * specDir({ root: "/repo", branch: "figentra/sta-12-billing" }); // { dir: ".agents/specs/sta-12-billing" }
 */
export function specDir(options: {
  readonly root: string;
  readonly branch?: string;
  readonly key?: string | undefined;
  readonly slug?: string | undefined;
  readonly config?: AgentsConfig;
}): { readonly dir: string } | { readonly error: string; readonly fix?: string } {
  const { root, branch = "", key, slug } = options;
  const config = options.config ?? loadAgentsConfig(root);
  const keys = config.keys;
  const k = key === undefined ? keys.keys(branch)[0] : keys.parse(key);
  const base = join(root, config.specsDir);
  const listing = existsSync(base) ? readdirSync(base) : [];
  if (!k) {
    if (key !== undefined) return { error: `no issue key in --key ${key}`, fix: "--key <key>" };
    const tail = branch.split("/").pop() ?? "";
    const named = tail
      ? listing.filter((d) => {
          const own = keys.folderKey(d);
          return own !== undefined && d.slice(own.length + 1) === tail;
        })
      : [];
    if (named.length === 1) return { dir: `${config.specsDir}/${named[0] ?? ""}` };
    return {
      error: `no issue key in branch \`${branch}\` and ${named.length > 0 ? `several spec folders named for it: ${named.join(", ")}` : "no spec folder named for its slug"}`,
      fix: "--key <key>",
    };
  }
  const existing = listing.filter((d) => keys.folderKey(d) === k);
  if (existing.length > 1)
    return { error: `several folders for ${keys.display(k)}: ${existing.join(", ")}` };
  if (existing.length === 1) return { dir: `${config.specsDir}/${existing[0] ?? ""}` };
  const name = keys.folder(k, slug ?? "");
  if (keys.folderKey(name) !== k)
    return { error: `no folder for ${keys.display(k)} yet`, fix: "--slug <kebab-case short name>" };
  return { dir: `${config.specsDir}/${name}` };
}
