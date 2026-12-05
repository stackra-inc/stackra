/**
 * Stackra file contract:
 * Purpose: unit tests of `compoundMembersOf` (STA-3297, review M5): a compound's upper-case members are read from its
 *          `Object.assign`, a plain component has none, an unknown folder or a re-export is undefined, and the real
 *          native SidePanel has Header, Title, Body and Footer, not the web's Inset, Panel, Handle or Launcher.
 * Boundary: reads a throwaway folder in the OS temp directory and the real @stackra/ui sources; writes only the temp.
 * Runtime: node
 * Governing contract: STA-3297 (the catalogue lists the parts each platform has).
 */
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import { compoundMembersOf } from "../compound-members.function.ts";

const ui = join(import.meta.dirname, "../../../ui/src");
let folder = "";

afterEach(() => {
  if (folder) rmSync(folder, { recursive: true, force: true });
});

/** A throwaway component folder holding `source` as its `.tsx`. */
function plant(source: string): string {
  folder = mkdtempSync(join(tmpdir(), "compound-"));
  writeFileSync(join(folder, "thing.tsx"), source);
  return folder;
}

describe("compoundMembersOf", () => {
  it("reads a compound's upper-case members, not its functions", () => {
    const dir = plant(
      [
        "export const Thing: typeof Root & Parts = Object.assign(Root, {",
        "  Header: ThingHeader,",
        "  Body,",
        "  open: (id: string) => show(id),",
        "});",
      ].join("\n"),
    );
    expect([...(compoundMembersOf(dir, "Thing") ?? [])]).toEqual(["Header", "Body"]);
  });

  it("gives a plain component no members, and an unknown one undefined", () => {
    expect(compoundMembersOf(plant("export function Thing() { return null; }"), "Thing")).toEqual(
      new Set(),
    );
    expect(compoundMembersOf(plant('export { Thing } from "heroui";'), "Thing")).toBeUndefined();
    expect(compoundMembersOf(join(tmpdir(), "no-such-folder-stackra"), "Thing")).toBeUndefined();
  });

  it("reads the real SidePanel per platform", () => {
    expect([...(compoundMembersOf(join(ui, "native/side-panel"), "SidePanel") ?? [])]).toEqual([
      "Header",
      "Title",
      "Body",
      "Footer",
    ]);
    expect(compoundMembersOf(join(ui, "react/side-panel"), "SidePanel")?.has("Inset")).toBe(true);
    expect(compoundMembersOf(join(ui, "native/sidebar"), "Sidebar")).toEqual(new Set());
  });
});
