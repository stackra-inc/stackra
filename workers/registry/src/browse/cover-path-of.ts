/**
 * Stackra file contract:
 * Purpose: `coverPathOf`: the image a package declares for its card, read from its `stackra` manifest field: `cover`
 *          first, then `icon` (STA-3826). Both the card (to decide between the declared image and the generated
 *          cover) and the cover route (to find the file in the tarball) read it, so they always agree.
 * Boundary: pure. Accepts only a relative path inside the package, of a known image type (`COVER_TYPES`): no URL (a
 *           card never loads anything from another host), no absolute path, no `..`, no backslash, no control
 *           character. Anything else is no cover, never an error: the card falls back to the generated one.
 * Runtime: worker
 * Governing contract: ADR 0453 (decision 11: the `stackra` field); STA-3826.
 */
import { COVER_TYPES } from "#src/constants/cover-types.constant";
import type { DeclaredCover } from "#src/interfaces/declared-cover.interface";

/** The longest declared path taken; a real asset path is far shorter. */
const MAX_PATH = 200;

/** A declared path, checked and normalised (`./a.png` becomes `a.png`), or null. */
const checkedPath = (value: unknown): string | null => {
  if (typeof value !== "string") return null;
  const path = value.trim().replace(/^\.\//, "");
  if (path === "" || path.length > MAX_PATH) return null;
  // A scheme (`https:`, `data:`), an absolute or parent path, a backslash or a control character is refused.
  if (path.includes(":") || path.startsWith("/") || path.includes("\\")) return null;
  // oxlint-disable-next-line no-control-regex -- refusing control characters is the point of this check
  if (/[\u0000-\u001F\u007F]/.test(path)) return null;
  if (path.split("/").some((part) => part === ".." || part === "." || part === "")) return null;
  return path;
};

/**
 * The checked cover or icon a `stackra` manifest field declares, or null.
 *
 * @example
 * coverPathOf({ kind: "package", cover: "./assets/cover.png" }); // { path: "assets/cover.png", role: "cover", type: "image/png" }
 * coverPathOf({ kind: "package", icon: "https://x.test/i.png" }); // null
 */
export function coverPathOf(stackra: Readonly<Record<string, unknown>>): DeclaredCover | null {
  for (const role of ["cover", "icon"] as const) {
    const path = checkedPath(stackra[role]);
    if (path === null) continue;
    const extension = path.slice(path.lastIndexOf(".") + 1).toLowerCase();
    const type = COVER_TYPES[extension];
    if (type !== undefined) return { path, role, type };
  }
  return null;
}
