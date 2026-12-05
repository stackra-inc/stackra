/**
 * Stackra file contract:
 * Purpose: `otherEngines(env, home, delivered?)`, every engine binary on this machine that is not the one Stackra
 *          delivered: each `encore` on `PATH`, the vendor installer's folder (`~/.encore/bin`), the usual Homebrew
 *          folders and mise's installs. Doctor names them as information (questionnaire V6, lesson L19): an engine
 *          that someone else installed can hold the one daemon every engine on the machine shares.
 * Boundary: reads folders only and runs none of what it finds (an engine Stackra did not verify is never started).
 *           Paths are compared after resolving links, so a Homebrew link and its target count once.
 * Runtime: node
 * Governing contract: amendment 2026-12-04 loop 1, step 5 (V6: doctor names other engines) and step 8.
 */
import { accessSync, constants, existsSync, readdirSync, realpathSync, statSync } from "node:fs";
import { delimiter, join } from "node:path";

/** The engine's program name, as the vendor ships it. */
const NAME = "encore";

/** Whether `path` is an executable file. */
function executable(path: string): boolean {
  try {
    accessSync(path, constants.X_OK);
    return statSync(path).isFile();
  } catch {
    return false;
  }
}

/** `path` with links resolved, or itself when that fails. */
function real(path: string): string {
  try {
    return realpathSync(path);
  } catch {
    return path;
  }
}

/**
 * The other engine binaries.
 *
 * @param env - the environment (`PATH`, `MISE_DATA_DIR`).
 * @param home - the home folder.
 * @param delivered - the delivered binary, left out of the list.
 * @example
 * otherEngines(process.env, homedir(), "/Users/ana/.cache/stackra/engine/1.58.10/engine/bin/encore");
 * // ["/opt/homebrew/bin/encore"]
 */
export function otherEngines(
  env: Readonly<Record<string, string | undefined>>,
  home: string,
  delivered?: string,
): readonly string[] {
  const candidates = (env["PATH"] ?? "")
    .split(delimiter)
    .filter((dir) => dir !== "")
    .map((dir) => join(dir, NAME));
  candidates.push(
    join(home, ".encore", "bin", NAME),
    join("/opt", "homebrew", "bin", NAME),
    join("/usr", "local", "bin", NAME),
  );
  // mise keeps each tool version in its own folder; the backend prefix varies (an `encore` suffix).
  const mise = join(env["MISE_DATA_DIR"] ?? join(home, ".local", "share", "mise"), "installs");
  if (existsSync(mise))
    for (const tool of readdirSync(mise).filter((name) => name.includes(NAME))) {
      try {
        for (const version of readdirSync(join(mise, tool)))
          candidates.push(join(mise, tool, version, "bin", NAME));
      } catch {
        // a stray file, or a folder we may not read: nothing to name
      }
    }

  const skip = delivered === undefined ? undefined : real(delivered);
  const seen = new Set<string>();
  const found: string[] = [];
  for (const path of candidates) {
    if (!executable(path)) continue;
    const key = real(path);
    if (key === skip || seen.has(key)) continue;
    seen.add(key);
    found.push(path);
  }
  return found;
}
