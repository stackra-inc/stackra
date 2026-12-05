/**
 * Stackra file contract:
 * Purpose: `emitEncoreApp`, the app file of a service's generated Encore application, at the member root (`encore.app`, gitignored):
 *          `{ id, lang: "typescript" }`, so `encore run` in the member (what `stackra dev` starts) finds its app and
 *          resolves the member's `#` imports and node_modules. The id is empty (local-only mode) since 0.34.0 (V13).
 * Boundary: pure; the caller passes the id (`encoreApp` passes an empty one and never reads a runway key). JSON
 *           only, no comment: Encore reads the file as is, and `generate` writes it only when its content changes.
 * Runtime: isomorphic
 * Governing contract: ADR 0091 (decision 2 as amended 2026-11-09: the app root is the member root; as amended
 *                     2026-11-10: the services are in `stackra-encore`); ADR 0029 (one Encore app); ADR 0296 (the
 *                     root runway); STA-1322; plan item V13.
 */
import type { GeneratedFile } from "#core/types/generated-file.type";

/**
 * The Encore app file of a service.
 *
 * @param id - the app id; empty for the local-only mode gen always writes.
 * @example
 * emitEncoreApp("").content; // '{\n  "id": "",\n  "lang": "typescript"\n}\n'
 */
export function emitEncoreApp(id: string): GeneratedFile {
  return {
    path: "encore.app",
    content: `${JSON.stringify({ id, lang: "typescript" }, null, 2)}\n`,
  };
}
