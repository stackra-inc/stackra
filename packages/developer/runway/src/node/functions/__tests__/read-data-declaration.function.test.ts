/**
 * Stackra file contract:
 * Purpose: unit tests of `readDataDeclaration`'s vault environment (STA-3858): a root runway with a `vault` section
 *          maps the runway environment through `vaultLayoutOf` (`production` is `prod`, `preview` shares `staging`), a
 *          `vault.environments` entry wins over the default, a root without a section keeps the runway environment's
 *          own name, a parsed root handed in is used as it is, and an invalid `vault` section fails naming its path.
 * Boundary: test only; temporary folders, no network. The fixtures hold the parts of a root runway this reader uses
 *           (the `vault` section and a `figentra-data` resource), not a complete root.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0544 (decisions 5 to 7); ADR 0525 (amendment of 2026-12-09);
 *                     STA-3858.
 */
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { describe, expect, it } from "@stackra/testing";
import { stringify } from "yaml";

import { RunwayInvalidError } from "#core/errors/runway-invalid.error";
import {
  EU_MAIN_DOCUMENT,
  PAY_MAIN_BLOCK,
} from "#core/functions/__tests__/fixtures/data-eu-main.fixture";
import type { RootRunway } from "#core/types/root-runway.type";
import { readDataDeclaration } from "#node/functions/read-data-declaration.function";

/** A repository whose root runway holds the Pay resource, plus `extra` top-level keys, and the EU cluster file. */
function repository(extra: Record<string, unknown> = {}): string {
  const root = mkdtempSync(join(tmpdir(), "runway-read-data-"));
  writeFileSync(
    join(root, "runway.yaml"),
    stringify({
      version: 3,
      ...extra,
      resources: { "main-db": { kind: "postgres", engine: "figentra-data", data: PAY_MAIN_BLOCK } },
    }),
  );
  mkdirSync(join(root, "data"));
  writeFileSync(join(root, "data", "eu-main.yaml"), stringify(EU_MAIN_DOCUMENT));
  return root;
}

/** The vault environment `readDataDeclaration` settles for `environment`. */
const vaultEnvironmentOf = (
  root: string,
  environment: string,
  runway?: RootRunway,
): string | undefined =>
  readDataDeclaration(root, {
    cluster: "eu-main",
    environment,
    ...(runway === undefined ? {} : { runway }),
  }).vaultEnvironment;

describe("readDataDeclaration vault environment", () => {
  it.each([
    ["dev", "dev"],
    ["preview", "staging"],
    ["staging", "staging"],
    ["production", "prod"],
  ])("maps %s to the vault environment %s through the vault section", (environment, expected) => {
    const root = repository({ vault: { project: "pay-prod" } });
    expect(vaultEnvironmentOf(root, environment)).toBe(expected);
  });

  it("takes the vault.environments entry over the default", () => {
    const root = repository({
      vault: { project: "pay-prod", environments: { production: "live" } },
    });
    expect(vaultEnvironmentOf(root, "production")).toBe("live");
  });

  it("keeps the runway environment's own name when the root has no vault section", () => {
    expect(vaultEnvironmentOf(repository(), "production")).toBe("production");
  });

  it("uses the parsed root a caller hands in", () => {
    const root = repository();
    const runway = { project: "pay", vault: { project: "pay-prod" } } as unknown as RootRunway;
    expect(vaultEnvironmentOf(root, "production", runway)).toBe("prod");
  });

  it("fails on an invalid vault section, naming its path", () => {
    const root = repository({ vault: { project: "Pay Prod" } });
    expect(() => vaultEnvironmentOf(root, "production")).toThrow(RunwayInvalidError);
    expect(() => vaultEnvironmentOf(root, "production")).toThrow(/vault\.project/);
  });
});
