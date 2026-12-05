/**
 * Stackra file contract:
 * Purpose: `BIN_NAME`, the shape of a tool name the front door accepts in `stackra x <tool>` and as the program of an
 *          app's `stackra.tasks.<name>` override: letters, digits, `@`, `_`, then also `.` and `-`. It is never a path
 *          (no `/` or `\`), never hidden (no leading `.`) and never reads as a flag (no leading `-`).
 * Boundary: data only; the callers look the name up in `node_modules/.bin` themselves.
 * Runtime: node
 * Governing contract: amendment 2026-12-04 item A45 (rule 1 and open problem b); front-door review of 2026-12-04
 *                     (H1, L6).
 */

/** A bin name: a plain file name in `node_modules/.bin`, never a path, a hidden file or a flag. */
export const BIN_NAME = /^[A-Za-z0-9@_][A-Za-z0-9@._-]*$/u;
