/**
 * Stackra file contract:
 * Purpose: unit tests of `readManifests`: the committed manifests of apps, category packages, services and workers are
 *          read in path order; a member without one and a repository without member folders are skipped; a symbolic
 *          link is never followed (a linked manifest file, a linked member folder, a linked `services` folder), so a
 *          JSON file outside the root is never served; an unreadable manifest throws, or is handed to `onUnreadable`
 *          and left out while the readable ones are returned.
 * Boundary: test only; writes throwaway files in the OS temp directory.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0294 (rule R10); ADR 0282 (decision 5).
 */
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { readManifests } from "#node/functions/read-manifests.function";

let root: string;
/** A folder beside the repository, outside its root: what a link must never reach. */
let outside: string;

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "stackra-mcp-"));
  outside = mkdtempSync(join(tmpdir(), "stackra-mcp-outside-"));
  writeFileSync(
    join(outside, "stackra.manifest.json"),
    JSON.stringify({ member: "outside", package: "@acme/outside", version: "1" }),
  );
  // A member-shaped folder too, so a followed `services` link would find a manifest one level down.
  mkdirSync(join(outside, "member"));
  writeFileSync(
    join(outside, "member", "stackra.manifest.json"),
    JSON.stringify({ member: "outside_member", package: "@acme/outside-member", version: "1" }),
  );
});

afterEach(() => {
  rmSync(root, { recursive: true, force: true });
  rmSync(outside, { recursive: true, force: true });
});

/** Writes a manifest for `member` under `folder`. */
function manifest(folder: string, member: string): void {
  mkdirSync(join(root, folder), { recursive: true });
  writeFileSync(
    join(root, folder, "stackra.manifest.json"),
    JSON.stringify({ member, package: `@acme/${member}`, version: "1" }),
  );
}

describe("readManifests", () => {
  it("reads every member's manifest in path order", () => {
    manifest("services/notifications", "notifications");
    manifest("services/commerce", "commerce");
    manifest("apps/console", "console");
    manifest("packages/data/loyalty-kit", "loyalty_kit");
    manifest("workers/static", "static");
    mkdirSync(join(root, "services", "draft"), { recursive: true });

    expect(readManifests(root).map((entry) => entry.member)).toEqual([
      "console",
      "loyalty_kit",
      "commerce",
      "notifications",
      "static",
    ]);
  });

  it("returns nothing for a repository without members", () => {
    expect(readManifests(root)).toEqual([]);
  });

  it("never follows a symbolic link to a manifest file outside the root", () => {
    manifest("services/commerce", "commerce");
    mkdirSync(join(root, "services", "linked"), { recursive: true });
    symlinkSync(
      join(outside, "stackra.manifest.json"),
      join(root, "services", "linked", "stackra.manifest.json"),
    );

    expect(readManifests(root).map((entry) => entry.member)).toEqual(["commerce"]);
  });

  it("never follows a linked member folder or a linked services folder", () => {
    manifest("apps/console", "console");
    mkdirSync(join(root, "workers"), { recursive: true });
    symlinkSync(outside, join(root, "workers", "linked"));
    symlinkSync(outside, join(root, "services"));

    expect(readManifests(root).map((entry) => entry.member)).toEqual(["console"]);
  });

  it("throws on an unreadable manifest, or hands it to onUnreadable and returns the readable ones", () => {
    manifest("services/commerce", "commerce");
    manifest("services/notifications", "notifications");
    writeFileSync(join(root, "services", "commerce", "stackra.manifest.json"), "{ not json");

    expect(() => readManifests(root)).toThrow(SyntaxError);
    const onUnreadable = vi.fn();
    expect(readManifests(root, onUnreadable).map((entry) => entry.member)).toEqual([
      "notifications",
    ]);
    expect(onUnreadable).toHaveBeenCalledWith(
      join(root, "services", "commerce", "stackra.manifest.json"),
      expect.any(SyntaxError),
    );
  });

  it("refuses a manifest above 5 MB", () => {
    mkdirSync(join(root, "services", "huge"), { recursive: true });
    writeFileSync(
      join(root, "services", "huge", "stackra.manifest.json"),
      `{}${" ".repeat(5 * 1024 * 1024)}`,
    );

    expect(() => readManifests(root)).toThrow(/services\/huge\/stackra\.manifest\.json holds/);
  });
});
