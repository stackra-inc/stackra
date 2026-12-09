/**
 * Stackra file contract:
 * Purpose: `readComposeSecrets(vault, path, names)`, the values a Compose stack revision needs, read from the vault
 *          by NAME (STA-3856 gap G1), refusing before anything runs when one is missing.
 * Boundary: the answer goes only to `ComposeHost.up`; nothing here logs, prints or stores a value, and the refusal
 *           names the missing names and the vault folder, never a value.
 * Runtime: node
 * Governing contract: ADR 0173; STA-3856.
 */
import { RunwayUnresolvedError } from "#core/errors/runway-unresolved.error";
import type { VaultReader } from "#core/ports/vault-reader.port";

/**
 * Reads `names` from `path`.
 *
 * @param vault - the vault reader.
 * @param path - the vault folder, `<project>/<environment>:<path>`.
 * @param names - the vault names to read.
 * @throws RunwayUnresolvedError naming every name the vault does not hold.
 * @example
 * const values = await readComposeSecrets(vault, "figentra-os/staging:/runtime/zitadel", ["ZITADEL_MASTERKEY"]);
 */
export async function readComposeSecrets(
  vault: VaultReader,
  path: string,
  names: readonly string[],
): Promise<ReadonlyMap<string, string>> {
  if (names.length === 0) return new Map();
  const values = await vault.read(path, names);
  const missing = names.filter((name) => !values.has(name));
  if (missing.length > 0)
    throw new RunwayUnresolvedError(
      `the vault holds no ${missing.join(", ")} at ${path}: create them there, then run the deploy again`,
    );
  // Only the names asked for travel on, whatever else a driver answered.
  return new Map(names.map((name) => [name, values.get(name) as string]));
}
