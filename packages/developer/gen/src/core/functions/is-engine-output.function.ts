/**
 * Stackra file contract:
 * Purpose: `isEngineOutput(path)`, whether a generated file belongs to the engine tree, not to the member: the app file
 *          (`encore.app`), the generated services (`stackra-encore/**`, their copies of the compiled migrations
 *          included), and the wiring suite with the config that runs it (`ENCORE_WIRING_TEST`, `ENCORE_WIRING_CONFIG`),
 *          which import those services. Gen writes these only into an engine root outside the source tree, and only
 *          when the node engine needs them (`stackra dev` on the engine, `stackra test --tier wiring`,
 *          `stackra gen --engine` before a runway image or compose build); never into the member folder, and never in
 *          a commit (ADR 0091, amendment of 2026-12-09).
 * Boundary: pure; `path` is relative to the member root, with `/` separators. A member of an existing Encore app
 *           (amendment of 2026-11-30) is the one exception gen keeps: its host app builds from git, so gen still writes
 *           and checks its output in the member; this function does not decide that.
 * Runtime: isomorphic
 * Governing contract: ADR 0091 (amendment of 2026-12-09); STA-3916.
 */
import { ENCORE_SERVICES_DIR } from "#core/constants/encore-services-dir.constant";
import { ENCORE_WIRING_CONFIG } from "#core/constants/encore-wiring-config.constant";
import { ENCORE_WIRING_TEST } from "#core/constants/encore-wiring-test.constant";

/** The engine's app file, at the engine root. */
const ENGINE_APP_FILE = "encore.app";

/** The engine-only files outside the generated services folder. */
const ENGINE_FILES = new Set([ENGINE_APP_FILE, ENCORE_WIRING_TEST, ENCORE_WIRING_CONFIG]);

/**
 * Whether the member-relative `path` is engine output.
 *
 * @param path - a generated file's path, relative to the member root.
 * @example
 * isEngineOutput("stackra-encore/shop/api.ts"); // true
 * isEngineOutput("encore.app"); // true
 * isEngineOutput(".stackra/entry/server.ts"); // false
 */
export function isEngineOutput(path: string): boolean {
  return ENGINE_FILES.has(path) || path.startsWith(`${ENCORE_SERVICES_DIR}/`);
}
