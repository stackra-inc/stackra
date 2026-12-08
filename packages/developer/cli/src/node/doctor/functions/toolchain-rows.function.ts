/**
 * Stackra file contract:
 * Purpose: `toolchainRows(rootManifest, versionOf)`, the doctor rows for the node and pnpm on PATH, checked against the
 *          versions the workspace's root package.json asks for, and whether both meet them (`met`). Node must meet
 *          `engines.node`; pnpm must meet `engines.pnpm`, or, when that is absent, the major version `packageManager`
 *          pins (`pnpm@12.16.1` asks for `>=12.0.0`: pnpm switches itself to the exact pin). A tool the manifest asks
 *          nothing of passes when it is on PATH at all. `doctorChecks` adds these rows when mise is not installed
 *          (a missing mise only warns, STA-3765): a failing row stops `stackra dev` and names the version that is
 *          needed, and `met` lets the `mise installed` warning say that both meet the app's versions (STA-3777).
 * Boundary: pure; `versionOf` is how a tool's version is found (`doctorChecks` runs `<tool> --version`; tests pass a
 *           table), and the manifest is read loosely, since it is checked elsewhere. A range `versionSatisfies` cannot
 *           read gives a warning row and `met: false`: nothing is refused on a guess, and nothing is said to meet it.
 * Runtime: node
 * Governing contract: STA-3777 (mise is optional when node and pnpm already meet the app's versions); ADR 0027;
 *                     STA-1952 spec FR-019 (`stackra dev` checks the machine before it starts).
 */
import { versionSatisfies } from "#node/doctor/functions/version-satisfies.function";
import type { DoctorResult } from "#node/doctor/types/doctor-result.type";

/** What one tool must meet, and where that came from, for the row's text. */
type Requirement = { readonly range: string; readonly source: string } | undefined;

/** A plain object, or an empty one: the manifest is read loosely here. */
const mapping = (value: unknown): Readonly<Record<string, unknown>> =>
  typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};

/** Where each tool is installed from, for a failing row's fix. */
const INSTALL: Readonly<Record<"node" | "pnpm", string>> = {
  node: "https://nodejs.org/en/download",
  pnpm: "https://pnpm.io/installation",
};

/** The tool's name as the rows print it. */
const LABEL: Readonly<Record<"node" | "pnpm", string>> = { node: "Node.js", pnpm: "pnpm" };

/**
 * The version each tool must meet, from the root package.json.
 *
 * @param rootManifest - the workspace's root package.json, as parsed.
 */
function requirements(rootManifest: unknown): Readonly<Record<"node" | "pnpm", Requirement>> {
  const manifest = mapping(rootManifest);
  const engines = mapping(manifest["engines"]);
  const node = engines["node"];
  const pnpm = engines["pnpm"];
  // `packageManager` is `pnpm@<version>` with an optional `+sha…` hash; only its major version is a floor here.
  const pinned = /^pnpm@(\d+)\./.exec(
    typeof manifest["packageManager"] === "string" ? manifest["packageManager"] : "",
  );
  return {
    node:
      typeof node === "string" && node.trim() !== ""
        ? { range: node, source: "package.json engines.node" }
        : undefined,
    pnpm:
      typeof pnpm === "string" && pnpm.trim() !== ""
        ? { range: pnpm, source: "package.json engines.pnpm" }
        : pinned
          ? { range: `>=${pinned[1]}.0.0`, source: "package.json packageManager" }
          : undefined,
  };
}

/**
 * The rows for node and pnpm, and whether both meet the workspace's versions.
 *
 * @param rootManifest - the workspace's root package.json, as parsed; `undefined` asks nothing of either tool.
 * @param versionOf - the version a tool on PATH prints, or `undefined` when it is not on PATH or does not answer.
 * @example
 * toolchainRows({ engines: { node: ">=24.0.0" } }, (tool) => (tool === "node" ? "v22.3.0" : "12.16.1"));
 * // { met: false, rows: [{ name: "Node.js version", status: "fail", detail: "found 22.3.0; …", … }, …] }
 */
export function toolchainRows(
  rootManifest: unknown,
  versionOf: (tool: "node" | "pnpm") => string | undefined,
): { readonly met: boolean; readonly rows: readonly DoctorResult[] } {
  const needs = requirements(rootManifest);
  const rows = (["node", "pnpm"] as const).map((tool): DoctorResult => {
    const need = needs[tool];
    const name = `${LABEL[tool]} version`;
    const wanted = need === undefined ? "" : ` ${need.range} (${need.source})`;
    const fix = `install ${LABEL[tool]}${wanted || " (any version)"} from ${INSTALL[tool]}, or install mise and run mise install`;
    // `node --version` prints `v24.11.0`; the rows show the bare version.
    const found = versionOf(tool)?.trim().replace(/^v/, "");
    if (found === undefined || found === "")
      return {
        name,
        status: "fail",
        detail: `not on PATH; the app needs${wanted || ` ${LABEL[tool]}`}`,
        fix,
      };
    if (need === undefined) return { name, status: "ok", detail: found };
    const meets = versionSatisfies(found, need.range);
    if (meets === undefined)
      return {
        name,
        status: "warn",
        detail: `found ${found}; cannot read the range ${need.range} (${need.source})`,
        fix: "install mise and run mise install, so the pinned version is used",
      };
    return meets
      ? { name, status: "ok", detail: found }
      : { name, status: "fail", detail: `found ${found}; the app needs${wanted}`, fix };
  });
  return { met: rows.every((row) => row.status === "ok"), rows };
}
