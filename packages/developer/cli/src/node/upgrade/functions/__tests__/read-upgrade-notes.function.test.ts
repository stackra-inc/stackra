/**
 * Stackra file contract:
 * Purpose: unit tests of the upgrade notes readers: `upgradeNoteLine` names a version's line; `plainUpgradeNote` takes
 *          the front matter, drops the file contract and the MDX tags, writes steps as items and links out against
 *          the docs origin; `readUpgradeNotes` answers the lines after `from` up to `to`, oldest first, from the first
 *          folder that has each, marks a pending note, skips the index page, and names the target's page with no text
 *          when only an older CLI's copy is there; `upgradeNotesFolders` lists the app's repository folder, then the
 *          shipped copies newest CLI first.
 * Boundary: test only; writes folders under the OS temp folder and removes them.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0013 (decision 5); ADR 0199 (decision 2); STA-145.
 */
import { join } from "node:path";

import { afterEach, describe, expect, it } from "@stackra/testing";

import { NOTE_0_37 } from "#node/upgrade/functions/__tests__/note-0-37";
import { fixtureWorkspace } from "#node/upgrade/functions/__tests__/fixture-workspace";
import { plainUpgradeNote } from "#node/upgrade/functions/plain-upgrade-note.function";
import { readUpgradeNotes } from "#node/upgrade/functions/read-upgrade-notes.function";
import { upgradeNoteLine } from "#node/upgrade/functions/upgrade-note-line.function";
import { upgradeNotesFolders } from "#node/upgrade/functions/upgrade-notes-folders.function";

const NOTE_0_35 = `---
title: "Upgrade to 0.35"
description: "Move an app from 0.34.x to 0.35.0."
---

From **0.34.x** to **0.35.0**.
`;

let remove: (() => void) | undefined;

afterEach(() => remove?.());

describe("upgradeNoteLine", () => {
  it("names the line a version belongs to and the release that opens it", () => {
    expect(upgradeNoteLine("0.37.2")).toEqual({ line: "0-37", version: "0.37.0" });
    expect(upgradeNoteLine("2.1.0")).toEqual({ line: "2", version: "2.0.0" });
    expect(() => upgradeNoteLine("latest")).toThrow("not an exact version: latest");
  });
});

describe("plainUpgradeNote", () => {
  it("reads the front matter, drops the comment and the tags, and links out", () => {
    const note = plainUpgradeNote(NOTE_0_37, "https://docs.test");
    expect(note.title).toBe("Upgrade to 0.37");
    expect(note.description).toBe(
      "Move an app from 0.36.x to 0.37.0: the tenant stores move to Postgres.",
    );
    expect(note.text).not.toContain("file contract");
    expect(note.text).not.toMatch(/<\/?Steps?/);
    expect(note.text).toContain(
      "See Upgrade to 0.35 (https://docs.test/customers/upgrading/0-35) first.",
    );
    expect(note.text).toContain(
      "- Move the pins and install:\n  Set the `stackra` catalog to `0.37.0`, then run `stackra install`.",
    );
    expect(note.text).toContain("- Regenerate:\n  Run `stackra gen`.");
    expect(note.text.startsWith("From **0.36.x**")).toBe(true);
  });
});

describe("readUpgradeNotes", () => {
  it("answers each line after from up to to, oldest first, the first folder winning", () => {
    const fixture = fixtureWorkspace({
      "new/0-37.mdx": NOTE_0_37,
      "new/index.mdx": "---\ntitle: Upgrading\n---\n",
      "old/0-35.mdx": NOTE_0_35,
      "old/0-37.mdx": "---\ntitle: stale\n---\n",
    });
    remove = fixture.remove;
    const folders = [
      { dir: join(fixture.root, "new"), upTo: undefined },
      { dir: join(fixture.root, "old"), upTo: "0.37.0" },
    ];
    const notes = readUpgradeNotes(folders, "0.34.2", "0.37.0");
    expect(notes.map((note) => [note.line, note.version, note.title, note.pending])).toEqual([
      ["0-35", "0.35.0", "Upgrade to 0.35", false],
      ["0-37", "0.37.0", "Upgrade to 0.37", true],
    ]);
    expect(notes[1]?.url).toBe("https://docs.stackra.figentra.com/customers/upgrading/0-37");
    // A move inside one line crosses no note; a line already reached is not crossed again.
    expect(readUpgradeNotes(folders, "0.37.0", "0.37.1")).toEqual([]);
    expect(readUpgradeNotes(folders, "0.35.0", "0.36.1")).toEqual([]);
  });

  it("names the target's page with no text when only an older CLI's copy is there", () => {
    const fixture = fixtureWorkspace({ "shipped/0-35.mdx": NOTE_0_35 });
    remove = fixture.remove;
    const notes = readUpgradeNotes(
      [{ dir: join(fixture.root, "shipped"), upTo: "0.36.1" }],
      "0.34.0",
      "0.37.0",
    );
    expect(notes.map((note) => [note.line, note.text === undefined])).toEqual([
      ["0-35", false],
      ["0-37", true],
    ]);
    expect(notes[1]?.url).toBe("https://docs.stackra.figentra.com/customers/upgrading/0-37");
  });
});

describe("upgradeNotesFolders", () => {
  it("lists the app's own notes, then the shipped copies, the newest CLI first", () => {
    const fixture = fixtureWorkspace({
      "app/apps/docs/src/docs/customers/upgrading/0-37.mdx": NOTE_0_37,
      "app/node_modules/@stackra/cli/package.json":
        '{ "name": "@stackra/cli", "version": "0.37.0" }',
      "app/node_modules/@stackra/cli/dist/upgrade-notes/0-37.mdx": NOTE_0_37,
      "launcher/package.json": '{ "name": "@stackra/cli", "version": "0.9.0" }',
      "launcher/dist/upgrade-notes/0-9.mdx": NOTE_0_35,
    });
    remove = fixture.remove;
    const app = join(fixture.root, "app");
    expect(upgradeNotesFolders(app, join(fixture.root, "launcher"))).toEqual([
      { dir: join(app, "apps/docs/src/docs/customers/upgrading"), upTo: undefined },
      { dir: join(app, "node_modules/@stackra/cli/dist/upgrade-notes"), upTo: "0.37.0" },
      { dir: join(fixture.root, "launcher/dist/upgrade-notes"), upTo: "0.9.0" },
    ]);
  });
});
