/**
 * Stackra file contract:
 * Purpose: `DeclaredCover`: the image a package declares for its card (package.json `stackra.cover` or `stackra.icon`),
 *          once `coverPathOf` has checked it (STA-3826).
 * Boundary: type only.
 * Runtime: worker
 * Governing contract: ADR 0453; STA-3826.
 */

/** A package's own, checked, card image. */
export interface DeclaredCover {
  /** The file's path inside the package (no `./`, no `..`, no leading `/`), as the tarball lists it. */
  readonly path: string;
  /** `cover` fills the card's cover band; `icon` sits in the band's tile over the generated pattern. */
  readonly role: "cover" | "icon";
  /** The media type the cover route serves the file with (`COVER_TYPES`). */
  readonly type: string;
}
