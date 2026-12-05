/**
 * Stackra file contract:
 * Purpose: unit tests of the placeholder recognition: `placeholderHash` ignores line endings, trailing spaces and final
 *          newlines in SVG text but not in a PNG; `isPlaceholder` knows a placeholder by content whatever its name; the
 *          shipped `placeholders/` are byte copies of the approved marks in `apps/docs/src/assets/brand/` (decision
 *          D4: unchanged); and every core entry of `PLACEHOLDER_HASHES` is the hash of the approved file it names.
 * Boundary: test only; reads the shipped placeholders and the approved brand folder.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0441 (as amended: the app asset kit, decisions D4 and D5).
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "@stackra/testing";

import { PLACEHOLDER_HASHES } from "#core/constants/placeholder-hashes.constant";
import { PLACEHOLDERS } from "#core/functions/__tests__/placeholders.fixture";
import { isPlaceholder } from "#core/functions/is-placeholder.function";
import { placeholderHash } from "#core/functions/placeholder-hash.function";

const REPO = fileURLToPath(new URL("../../../../../../../", import.meta.url));
const read = (path: string) => new Uint8Array(readFileSync(path));
const encode = (text: string) => new TextEncoder().encode(text);

/** Each shipped placeholder and the approved file it copies. */
const COPIES = {
  "mark.svg": "apps/docs/src/assets/brand/app-icon/app-icon-light.svg",
  "mark.mono.png": "apps/docs/src/assets/brand/app-icon/app-icon-android-foreground-1024.png",
  "logo.svg": "apps/docs/src/assets/brand/logos/stackra-wordmark-light.svg",
  "logo.dark.svg": "apps/docs/src/assets/brand/logos/stackra-wordmark-dark.svg",
};

describe("placeholder recognition", () => {
  it("normalises SVG text, never PNG bytes", () => {
    const svg = '<svg xmlns="http://www.w3.org/2000/svg">\n  <path d="M0 0"/>\n</svg>';
    const same = svg.replaceAll("\n", "  \r\n") + "\r\n\r\n";
    expect(placeholderHash("a.svg", encode(same))).toBe(placeholderHash("b.SVG", encode(svg)));
    expect(placeholderHash("a.png", encode(same))).not.toBe(placeholderHash("a.png", encode(svg)));
  });

  it("knows a placeholder by content, under any name and with Windows line endings", () => {
    const mark = read(join(PLACEHOLDERS, "mark.svg"));
    const crlf = new TextEncoder().encode(
      new TextDecoder().decode(mark).replaceAll("\n", "\r\n") + "\r\n",
    );
    expect(isPlaceholder("my-own-mark.svg", mark)).toBe(true);
    expect(isPlaceholder("mark.svg", crlf)).toBe(true);
    expect(isPlaceholder("mark.svg", new TextEncoder().encode("<svg/>"))).toBe(false);
  });

  it("ships the approved marks unchanged, with their NOTICE", () => {
    for (const [file, approved] of Object.entries(COPIES))
      expect(read(join(PLACEHOLDERS, file)), file).toEqual(read(join(REPO, approved)));
    expect(readFileSync(join(PLACEHOLDERS, "NOTICE"), "utf8")).toContain(
      "NOT covered by the MIT licence",
    );
  });

  it("lists the hash of every approved file it names in core", () => {
    const core = Object.entries(PLACEHOLDER_HASHES).filter(([, file]) => file.startsWith("apps/"));
    expect(core.length).toBeGreaterThan(10);
    for (const [hash, file] of core) {
      expect(existsSync(join(REPO, file)), file).toBe(true);
      expect(placeholderHash(file, read(join(REPO, file))), file).toBe(hash);
    }
    for (const file of Object.keys(COPIES))
      expect(isPlaceholder(file, read(join(PLACEHOLDERS, file))), file).toBe(true);
  });
});
