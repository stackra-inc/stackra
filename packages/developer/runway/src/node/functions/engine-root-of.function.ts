/**
 * Stackra file contract:
 * Purpose: `engineRootOf(member, options)`, where a service member's engine tree lives: outside the source tree, in
 *          the per-user engine cache, under the folder of its workspace, at the member's path inside it
 *          (`<cache>/apps/<workspace hash>/<member path>`), so the generated services' relative imports between
 *          members resolve there as they did in the repository. Gen writes the tree there (`writeEngineTree` of
 *          `@stackra/gen/node`, run by `stackra gen --engine`, `stackra dev` on the engine and the wiring tier), the
 *          engine runs there, and runway's deploy tree copies it from there (ADR 0091, amendment of 2026-12-09).
 *          The cache is the engine's own: `$STACKRA_ENGINE_CACHE` when set, else `$XDG_CACHE_HOME/stackra/engine`,
 *          else `~/.cache/stackra/engine`, the folder the CLI delivers the pinned engine into.
 * Boundary: pure apart from looking for the workspace's `pnpm-workspace.yaml` above `member` (and `realpath` of the
 *           workspace, so a linked checkout and its target share one tree). Creates nothing. A relative
 *           `STACKRA_ENGINE_CACHE` or `XDG_CACHE_HOME` is ignored, as the engine cache does.
 * Runtime: node
 * Governing contract: ADR 0091 (amendment of 2026-12-09); STA-3270 (the engine cache); STA-3916.
 */
import { createHash } from "node:crypto";
import { existsSync, realpathSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, isAbsolute, join, relative, resolve } from "node:path";

/** The file that marks a workspace root. */
const WORKSPACE_FILE = "pnpm-workspace.yaml";

/** The nearest folder at or above `from` holding `pnpm-workspace.yaml`, or undefined. */
function workspaceOf(from: string): string | undefined {
  let folder = from;
  for (;;) {
    if (existsSync(join(folder, WORKSPACE_FILE))) return folder;
    const parent = dirname(folder);
    if (parent === folder) return undefined;
    folder = parent;
  }
}

/** `path` with its links resolved, or as it is when it does not exist. */
function real(path: string): string {
  try {
    return realpathSync(path);
  } catch {
    return path;
  }
}

/**
 * The engine root of the service member at `member`.
 *
 * @param member - the member root.
 * @param options - `workspace` (default: the nearest folder holding `pnpm-workspace.yaml`, else the member's parent),
 *                  `env` (default `process.env`) and `home` (default `os.homedir()`).
 * @example
 * engineRootOf("/repo/services/shop", { env: {}, home: "/home/me" });
 * // "/home/me/.cache/stackra/engine/apps/3f9c1d2e4b5a6c7d/services/shop"
 */
export function engineRootOf(
  member: string,
  options: {
    readonly workspace?: string;
    readonly env?: Readonly<Record<string, string | undefined>>;
    readonly home?: string;
  } = {},
): string {
  const env = options.env ?? process.env;
  const root = real(resolve(member));
  const workspace = real(resolve(options.workspace ?? workspaceOf(root) ?? dirname(root)));
  const own = env["STACKRA_ENGINE_CACHE"];
  const xdg = env["XDG_CACHE_HOME"];
  const cache =
    own !== undefined && isAbsolute(own)
      ? own
      : join(
          xdg !== undefined && isAbsolute(xdg) ? xdg : join(options.home ?? homedir(), ".cache"),
          "stackra",
          "engine",
        );
  const key = createHash("sha256").update(workspace).digest("hex").slice(0, 16);
  return join(cache, "apps", key, relative(workspace, root));
}
