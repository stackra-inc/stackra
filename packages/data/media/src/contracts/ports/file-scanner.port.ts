/**
 * Stackra file contract:
 * Purpose: the `FileScanner` port: the malware scan of a stored file before `MediaLibrary` places it at a served path
 *          or links it (the ADR 0222 scan gate). Config
 *          `media.scanner` picks the driver: `guard_duty` where AWS GuardDuty malware protection runs in the region,
 *          `clamav` where it does not (GCP Dammam, a local stack), `memory` in tests.
 * Boundary: an abstract class that is its own token, keyed `media.FileScanner`. `path` is the `FileSystem` key of the
 *           object; `read` gives its bytes, which only a scanner that receives the bytes calls (GuardDuty scans the
 *           object in place). A caller that holds no bytes and moves the object as it is stored (a tus upload's claim,
 *           which may be gigabytes) also passes the `size` it stat'ed, so no scanner has to read the file whole to
 *           judge it: GuardDuty vouches for the tagged object of that size and clamd refuses one above its limit before
 *           reading. A scanner that cannot decide answers `failed`, never throws for the file's sake; it
 *           throws only when it cannot be reached. Which environment runs which scanner is runway's value.
 * Runtime: isomorphic
 * Governing contract: ADR 0222 (files: scanning); ADR 0354 (a driver for both clouds, ClamAV where GuardDuty is not
 *                     offered); ADR 0294 (decisions 4 and 16); OS-142.
 */
import { Port } from "@stackra/contracts";

import type { ScanResult } from "#contracts/types/scan-result.type";

/**
 * Scans one stored file.
 *
 * @example
 * const result = await scanner.scan(path, () => files.read(path));
 * if (result.verdict === ScanVerdict.Infected) await quarantine(path, result.threats);
 */
export abstract class FileScanner extends Port {
  /** Type-only port key, so `DriverName<FileScanner>` narrows to this port's drivers. */
  declare readonly "~key": "media.FileScanner";

  /**
   * The verdict on the object at `path`.
   *
   * @param path - the object's `FileSystem` key.
   * @param read - its bytes, read only by a scanner that needs them.
   * @param size - given only by a caller that holds no bytes and moves the object as it is stored (a tus upload's
   *               claim): the object's size from the caller's own stat, which the caller checks again after the scan
   *               before it moves anything. A scanner that reads a verdict the store keeps on the object (GuardDuty)
   *               then vouches for the object of that size without reading its bytes; a scanner that sends the bytes
   *               (clamd) refuses one above its limit before reading it. Omitted, a scanner that pins its verdict to
   *               bytes compares the object with `read`'s, as a signed `PUT` upload's claim needs.
   * @throws Error when the scanner cannot be reached.
   */
  abstract scan(path: string, read: () => Promise<Uint8Array>, size?: number): Promise<ScanResult>;
}
