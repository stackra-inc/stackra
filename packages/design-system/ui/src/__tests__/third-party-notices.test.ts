/**
 * Stackra file contract:
 * Purpose: proves @stackra/ui ships the licence of the code it ports: `THIRD_PARTY_NOTICES.md` is in the `files`
 *          field (so `npm pack` puts it in the tarball), it lists every source file whose header names a port, each
 *          listed file carries that header on real lines, and the package entry matches the root notices.
 * Boundary: reads the package's own files and the root `THIRD_PARTY_NOTICES.md`; no build and no pack.
 * Runtime: node
 * Governing contract: ADR 0291 (ported code keeps its headers and is listed); ADR 0195 (decision 4).
 */
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

/** The package folder (`packages/design-system/ui`). */
const PACKAGE = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
/** The repository root, three folders up from the package. */
const ROOT = resolve(PACKAGE, "../../..");
/** The notices file the tarball carries. */
const NOTICES = readFileSync(join(PACKAGE, "THIRD_PARTY_NOTICES.md"), "utf8");
/** The header line every ported file opens its provenance with. */
const PORTED = "Portions ported from shadcn/ui";

/** Every `.ts`/`.tsx` file under `dir`, tests left out. */
function sources(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === "__tests__" ? [] : sources(path);
    return /\.tsx?$/.test(entry.name) ? [path] : [];
  });
}

/** The files the notices list under "Ported into `src/react/`", relative to `src/react`. */
function listedFiles(): string[] {
  return [...NOTICES.matchAll(/^ {2}- `([^`]+\.tsx?)`$/gm)].map((match) => match[1] ?? "");
}

/** The licence text of a notices file: its first fenced `text` block. */
function licence(text: string): string {
  return /```text\n([\s\S]*?)```/.exec(text)?.[1] ?? "";
}

describe("@stackra/ui third-party notices", () => {
  it("are in the files field, so the tarball carries them", () => {
    const pkg = JSON.parse(readFileSync(join(PACKAGE, "package.json"), "utf8")) as {
      files: string[];
    };
    expect(pkg.files).toContain("THIRD_PARTY_NOTICES.md");
  });

  it("list every source file whose header names a port, and only those", () => {
    const react = join(PACKAGE, "src/react");
    const ported = sources(join(PACKAGE, "src"))
      .filter((file) => readFileSync(file, "utf8").includes(PORTED))
      .map((file) => relative(react, file));
    // oxlint-disable-next-line unicorn/no-array-sort -- sorts arrays built here; toSorted is ES2023 and the base lib is ES2022
    expect(listedFiles().sort()).toEqual(ported.sort());
  });

  it("each listed file names its upstream commit on a real comment line, not a literal \\n", () => {
    for (const file of listedFiles()) {
      const text = readFileSync(join(PACKAGE, "src/react", file), "utf8");
      const header = text.slice(0, text.indexOf("*/"));
      expect(header, file).toContain(PORTED);
      expect(header, file).toContain("96da9cc7f1aa10580a3741664e2a77c721206c00");
      expect(header, file).not.toContain(String.raw`\n`);
    }
  });

  it("carry the same shadcn/ui entry and licence text as the root notices", () => {
    const root = readFileSync(join(ROOT, "THIRD_PARTY_NOTICES.md"), "utf8");
    expect(licence(NOTICES)).not.toBe("");
    expect(licence(NOTICES)).toBe(licence(root));
    for (const file of listedFiles()) expect(root, file).toContain(`- \`${file}\``);
  });
});
