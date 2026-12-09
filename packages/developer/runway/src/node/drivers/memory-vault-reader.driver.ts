/**
 * Stackra file contract:
 * Purpose: `MemoryVaultReaderDriver`, the in-memory driver of the `VaultReader` port (STA-3856 gap G1): answers the
 *          values a test put in, by vault folder and name, and records which names were asked for.
 * Boundary: calls nothing outside the process; holds only the test's placeholder values.
 * Runtime: node
 * Governing contract: ADR 0173; ADR 0263; STA-3856.
 */
import { Driver } from "@stackra/container";

import { VaultReader } from "#core/ports/vault-reader.port";

/**
 * A vault in memory.
 *
 * @example
 * const vault = Object.assign(new MemoryVaultReaderDriver(), {
 *   folders: { "figentra-os/staging:/runtime/zitadel": { ZITADEL_MASTERKEY: "placeholder" } },
 * });
 */
export class MemoryVaultReaderDriver extends Driver(VaultReader) {
  /** `<path>/<name>` of every name asked for, in order. */
  readonly asked: string[] = [];

  /** The values by vault folder, then by name; a test sets it. */
  folders: Readonly<Record<string, Readonly<Record<string, string>>>> = {};

  /** The values of `names` the folder holds. */
  override async read(
    path: string,
    names: readonly string[],
  ): Promise<ReadonlyMap<string, string>> {
    const folder = this.folders[path] ?? {};
    const found = new Map<string, string>();
    for (const name of names) {
      this.asked.push(`${path}/${name}`);
      const value = folder[name];
      if (value !== undefined) found.set(name, value);
    }
    return found;
  }
}
