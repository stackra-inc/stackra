/**
 * Stackra file contract:
 * Purpose: `engineLocalAppId(root, env?, platform?)`, the local id the engine gave the app at `root` (a five-letter id
 *          such as `es33w`), read from the engine's own app registry: the `app` table of `encore.db` in its config
 *          folder (`ENCORE_CONFIG_DIR`, else Go's `os.UserConfigDir()` + `encore`: `$HOME/Library/Application Support`
 *          on macOS, `$XDG_CONFIG_HOME` (when absolute) else `$HOME/.config` on Linux, `%AppData%` on Windows). The
 *          engine's external Postgres driver names an app's database after it (`<database>-<local id>-run`), so a
 *          `--postgres` dev session's `stackra db` can reach that database on the given server (STA-3294).
 * Boundary: opens the registry read-only through `node:sqlite` and runs one `SELECT`; writes nothing and starts
 *           nothing (the registry is in WAL mode, so a reader never blocks the daemon's writes). Undefined when the
 *           registry or the app's row is missing (the engine has not run the app on this machine). A registry that is
 *           there but cannot be read (locked, another schema) throws an error that says so and names the file, so
 *           the caller does not mistake it for "not made yet" (review L4). The table is the engine's own,
 *           undocumented (risk R1), like the external driver itself. The config folder is read from this process's
 *           environment, which is the daemon's when both run from the same shell.
 * Runtime: node
 * Governing contract: STA-3294 (question 10: `stackra db` resolves the address from the `--postgres` URL; review L4).
 */
import { existsSync, realpathSync } from "node:fs";
import { isAbsolute, join } from "node:path";
import { DatabaseSync } from "node:sqlite";

/** The registry's file name in the engine's config folder. */
const REGISTRY = "encore.db";

/**
 * The engine's config folder for this environment.
 *
 * @param env - the environment the engine runs with.
 * @param platform - the operating system.
 * @returns the folder, or undefined without a home or config folder.
 */
function configFolder(
  env: Readonly<Record<string, string | undefined>>,
  platform: NodeJS.Platform,
): string | undefined {
  const own = env["ENCORE_CONFIG_DIR"];
  if (own !== undefined && own !== "") return own;
  const home = env["HOME"];
  if (platform === "win32") {
    const roaming = env["AppData"] ?? env["APPDATA"];
    return roaming === undefined || roaming === "" ? undefined : join(roaming, "encore");
  }
  if (platform === "darwin")
    return home === undefined || home === ""
      ? undefined
      : join(home, "Library", "Application Support", "encore");
  const xdg = env["XDG_CONFIG_HOME"];
  if (xdg !== undefined && isAbsolute(xdg)) return join(xdg, "encore");
  return home === undefined || home === "" ? undefined : join(home, ".config", "encore");
}

/**
 * The local id the engine gave the app at `root`.
 *
 * @param root - the app's folder (the member root that holds `encore.app`).
 * @param env - the environment the engine runs with (`process.env` by default).
 * @param platform - the operating system (`process.platform` by default).
 * @returns the id, or undefined when the engine has none for that folder.
 * @throws Error naming the registry file when it is there but cannot be read.
 * @example
 * engineLocalAppId("/repo/services/shop"); // "es33w"
 */
export function engineLocalAppId(
  root: string,
  env: Readonly<Record<string, string | undefined>> = process.env,
  platform: NodeJS.Platform = process.platform,
): string | undefined {
  const folder = configFolder(env, platform);
  if (folder === undefined || !existsSync(join(folder, REGISTRY))) return undefined;
  // The engine records the folder as its client saw it; a linked path counts as the same app.
  const roots = new Set([root]);
  try {
    roots.add(realpathSync(root));
  } catch {
    // a folder that does not resolve is looked up as written
  }
  let registry: DatabaseSync | undefined;
  try {
    registry = new DatabaseSync(join(folder, REGISTRY), { readOnly: true });
    const lookup = registry.prepare("SELECT local_id FROM app WHERE root = ?");
    for (const candidate of roots) {
      const id = (lookup.get(candidate) as { readonly local_id?: unknown } | undefined)?.local_id;
      if (typeof id === "string" && /^[\da-z]+$/.test(id)) return id;
    }
    return undefined;
  } catch (error) {
    // Locked, another schema, or not a registry: say what failed, not "not made yet".
    const why = error instanceof Error ? error.message : String(error);
    throw new Error(`cannot read the engine's app registry ${join(folder, REGISTRY)}: ${why}`, {
      cause: error,
    });
  } finally {
    registry?.close();
  }
}
