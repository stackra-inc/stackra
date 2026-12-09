/**
 * Stackra file contract:
 * Purpose: `TarballContents`: what the publish checks, the README and the cover route need from a tarball.
 * Boundary: type only; filled by `readTarball`, which keeps no file body but package.json, the README and the one file
 *           a caller asks it to keep.
 * Runtime: worker
 * Governing contract: ADR 0453 (decision 7).
 */
import type { Bytes } from "#src/interfaces/bytes.type";

/** What the publish checks need from a tarball. */
export interface TarballContents {
  /** Paths relative to the archive's top folder, files only. */
  readonly files: readonly string[];
  /** The parsed package.json from the archive's top folder. */
  readonly packageJson: Readonly<Record<string, unknown>>;
  /** The top-level README's text (`README`, `README.md` or `README.markdown`, any case), when there is one. */
  readonly readme?: string;
  /** The bytes of the file `readTarball` was asked to keep (the declared cover or icon, STA-3826), when it is there. */
  readonly kept?: Bytes;
}
