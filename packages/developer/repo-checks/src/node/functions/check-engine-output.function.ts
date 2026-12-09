/**
 * Stackra file contract:
 * Purpose: `checkEngineOutput(files)`, the guard of ADR 0091's amendment of 2026-12-09: no engine output in the
 *          repository. A file under a member's `stackra-encore/` or an `encore.app` beside a member's
 *          `stackra.config.ts` is engine output an older Stackra wrote into the member (or someone committed); the
 *          engine tree lives only in the engine root outside the source tree, so each one is a finding.
 * Boundary: pure; `files` is the repository's file list (tracked, and untracked files git does not ignore). Two places
 *           are exempt: gen's golden trees (`__golden__/`, which record the engine tree as expected output), and a
 *           member of an existing Encore app (an `encore.app` in a folder above the member, amendment of 2026-11-30),
 *           whose host builds from git and needs that output committed.
 * Runtime: node
 * Governing contract: ADR 0091 (amendments of 2026-11-30 and 2026-12-09); STA-3916.
 */

/** A path inside a member's generated engine services: the member folder, then the folder. */
const ENGINE_SERVICES = /^(?:(.*)\/)?stackra-encore\/./;

/** The engine app file at a folder: the folder. */
const ENGINE_APP = /^(?:(.*)\/)?encore\.app$/;

/** The folders above `folder`, nearest first, ending with the repository root (`""`). */
function ancestors(folder: string): string[] {
  const parts = folder === "" ? [] : folder.split("/");
  return parts.map((_, index) => parts.slice(0, parts.length - 1 - index).join("/"));
}

/**
 * The engine-output findings of the repository.
 *
 * @param files - repository-relative paths with `/` separators.
 * @example
 * checkEngineOutput(["services/shop/stackra-encore/shop/api.ts"]); // one finding
 * checkEngineOutput(["services/shop/src/main.ts"]); // []
 */
export function checkEngineOutput(files: readonly string[]): string[] {
  const listed = new Set(files);
  const appAt = (folder: string): boolean =>
    listed.has(folder === "" ? "encore.app" : `${folder}/encore.app`);
  // A member inside an existing Encore app: an app file in a folder above it, below or at the repository root.
  const hosted = (member: string): boolean => ancestors(member).some(appAt);
  const findings = new Map<string, number>();
  for (const path of files) {
    if (path.split("/").includes("__golden__")) continue;
    const services = ENGINE_SERVICES.exec(path);
    const app = ENGINE_APP.exec(path);
    const member = services?.[1] ?? (app === null ? undefined : (app[1] ?? ""));
    if (member === undefined) continue;
    if (services !== null && hosted(member)) continue;
    // An app file counts only beside a member's config: a host app's own file is the host's.
    if (
      services === null &&
      !listed.has(member === "" ? "stackra.config.ts" : `${member}/stackra.config.ts`)
    )
      continue;
    findings.set(member, (findings.get(member) ?? 0) + 1);
  }
  return [...findings].map(
    ([member, count]) =>
      `${member || "."}: ${count} engine file(s) (stackra-encore/, encore.app) in the member; the engine tree lives outside the source tree since 0.37 (ADR 0091): run \`stackra gen\` to delete gen's own, delete the rest, and commit the deletion`,
  );
}
