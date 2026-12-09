/**
 * Stackra file contract:
 * Purpose: unit tests of `FRAMEWORK_SECRETS` (STA-4008): every row either names a format the vault makes or the
 *          command that issues it, never both; a literal row's default is one of its allowed values; each allowed list
 *          mirrors the reading package's driver list minus `memory` (`ACCESS_LOG_SINK_DRIVERS`,
 *          `RESOLVED_PACK_SOURCE_DRIVERS`), read from the package sources since runway does not depend on them; the
 *          `public-id` prefix and the events key format match what their readers parse.
 * Boundary: test only; reads two source files of this repository, never a secret.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0525 (amendment of 2026-12-09: framework secret formats);
 *                     STA-4008.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "@stackra/testing";

import { FRAMEWORK_SECRETS } from "#core/constants/framework-secrets.constant";
import { SecretFormat } from "#core/enums/secret-format.enum";

/** The repository's `packages` folder, from this file. */
const PACKAGES = fileURLToPath(new URL("../../../../../../", import.meta.url));

/** The string list a package's `<NAME> = [...] as const` declares, read from its source. */
function driversOf(file: string, constant: string): string[] {
  const source = readFileSync(`${PACKAGES}${file}`, "utf8");
  const list = new RegExp(`${constant} = \\[([^\\]]*)\\] as const`).exec(source)?.[1];
  if (list === undefined) throw new Error(`${constant} not found in ${file}`);
  return [...list.matchAll(/"([^"]+)"/g)].map((match) => match[1] ?? "");
}

describe("FRAMEWORK_SECRETS", () => {
  it("gives every row a format or an issuing command, never both", () => {
    for (const [name, row] of Object.entries(FRAMEWORK_SECRETS)) {
      expect(name).toMatch(/^[A-Z][A-Z0-9_]*$/);
      expect((row.format === undefined) !== (row.issuedBy === undefined)).toBe(true);
      if (row.format === SecretFormat.Literal) expect(row.allowed).toContain(row.value);
      if (row.format === SecretFormat.PublicId) expect(row.prefix).toMatch(/^[a-z]{2,6}$/);
    }
  });

  it("allows the access-log sinks and pack sources the packages ship, minus memory", () => {
    const sinks = driversOf(
      "security/access-log/src/core/constants/access-log-sink-drivers.constant.ts",
      "ACCESS_LOG_SINK_DRIVERS",
    );
    const sources = driversOf(
      "foundation/market-packs/src/core/constants/resolved-pack-source-drivers.constant.ts",
      "RESOLVED_PACK_SOURCE_DRIVERS",
    );
    expect(FRAMEWORK_SECRETS["STACKRA_ACCESS_LOG_SINK"]?.allowed).toEqual(
      sinks.filter((name) => name !== "memory"),
    );
    expect(FRAMEWORK_SECRETS["STACKRA_MARKET_PACKS_SOURCE"]?.allowed).toEqual(
      sources.filter((name) => name !== "memory"),
    );
  });

  it("makes the events signing key a key pair and leaves the claims key to runway identity apply", () => {
    expect(FRAMEWORK_SECRETS["STACKRA_EVENTS_SIGNING_KEY"]?.format).toBe(
      SecretFormat.Ed25519KeyPair,
    );
    expect(FRAMEWORK_SECRETS["STACKRA_COMMAND_AUDIT_SCOPE"]?.prefix).toBe("scp");
    expect(FRAMEWORK_SECRETS["ZITADEL_CLAIMS_SIGNING_KEY"]?.issuedBy).toBe("runway identity apply");
  });
});
