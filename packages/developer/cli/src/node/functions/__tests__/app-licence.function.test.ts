/**
 * Stackra file contract:
 * Purpose: unit tests of `appLicence`: the root `package.json`'s `license` as `stackra create` writes it (UNLICENSED,
 *          MIT, ISC), and undefined for a workspace with no root manifest, one with no licence, an empty one and a
 *          manifest that does not parse.
 * Boundary: test only; writes a throwaway workspace in the OS temp directory.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0195 (decision 7); ADR 0349 (decision 4).
 */
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "@stackra/testing";

import { appLicence } from "#node/functions/app-licence.function";

let root: string;

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "stackra-licence-"));
});

afterEach(() => {
  rmSync(root, { recursive: true, force: true });
});

/** Writes the workspace root's package.json. */
const manifest = (text: string) => writeFileSync(join(root, "package.json"), text);

describe(appLicence, () => {
  it.each(["UNLICENSED", "MIT", "ISC"])("reads the %s licence create wrote", (license) => {
    manifest(JSON.stringify({ name: "shop", license }));
    expect(appLicence(root)).toBe(license);
  });

  it("is undefined when the root states no licence", () => {
    expect(appLicence(root)).toBeUndefined();
    manifest(JSON.stringify({ name: "shop" }));
    expect(appLicence(root)).toBeUndefined();
    manifest(JSON.stringify({ name: "shop", license: " " }));
    expect(appLicence(root)).toBeUndefined();
    manifest("{ not json");
    expect(appLicence(root)).toBeUndefined();
  });
});
