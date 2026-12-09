/**
 * Stackra file contract:
 * Purpose: unit tests of `docsIconsModule`: the `app/icons.ts` of a Fumadocs site registers each Lucide name a
 *          component tag's `icon` attribute uses (double or single quotes, any component), once and sorted, with the
 *          MDX map's own bulb; it maps each name to its `lucide-react` component name (digits, the irregular few) and
 *          leaves out what is not a Lucide-shaped name and an `icon` on a lower-case (HTML) tag.
 * Boundary: test only; plain strings, no file system.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0514 (decision 10); ADR 0303 (decision 10); STA-3788.
 */
import { describe, expect, it } from "@stackra/testing";

import { docsIconsModule } from "#core/functions/docs-icons-module.function";

/** The registry lines of the module: `"name": lucide.Component,`. */
const entriesOf = (module: string): readonly string[] =>
  module
    .split("\n")
    .filter((line) => line.startsWith('  "'))
    .map((line) => line.trim());

describe("docsIconsModule", () => {
  it("registers only the map's bulb when no page names an icon", () => {
    const module = docsIconsModule(["# Title\n\nPlain prose."]);
    expect(module).toContain('import * as lucide from "@stackra/icons/react/lucide-icons";');
    expect(module).toContain("export const DOCS_ICONS = Object.freeze({");
    expect(entriesOf(module)).toEqual(['"lightbulb": lucide.Lightbulb,']);
  });

  it("collects every component tag's icon, once and sorted, in either quote", () => {
    const module = docsIconsModule([
      '<Card title="Start" icon="rocket" href="/start">Go.</Card>\n<Card icon="zap" title="Fast" />',
      "<Card\n  title='Fork'\n  icon='git-fork'\n>\n  Copy.\n</Card>",
      '<Accordion icon="zap" title="Again">Twice.</Accordion>',
    ]);
    expect(entriesOf(module)).toEqual([
      '"git-fork": lucide.GitFork,',
      '"lightbulb": lucide.Lightbulb,',
      '"rocket": lucide.Rocket,',
      '"zap": lucide.Zap,',
    ]);
  });

  it("names each icon's component as lucide-react exports it", () => {
    const module = docsIconsModule([
      [
        '<Card icon="book-open-text" />',
        '<Card icon="arrow-down-0-1" />',
        '<Card icon="axis-3d" />',
        '<Card icon="grid-2x2" />',
        '<Card icon="grid-3x2" />',
        '<Card icon="printer-3d" />',
      ].join("\n"),
    ]);
    expect(entriesOf(module)).toEqual([
      '"arrow-down-0-1": lucide.ArrowDown01,',
      '"axis-3d": lucide.Axis3D,',
      '"book-open-text": lucide.BookOpenText,',
      '"grid-2x2": lucide.Grid2X2,',
      '"grid-3x2": lucide.Grid3x2,',
      '"lightbulb": lucide.Lightbulb,',
      '"printer-3d": lucide.Printer3d,',
    ]);
  });

  it("leaves out a name that is not Lucide-shaped and an icon on an HTML tag", () => {
    const module = docsIconsModule([
      [
        '<Card icon="fa-solid fa-map" />',
        '<Card icon="Rocket" />',
        '<Card icon="orders::badge" />',
        '<Card icon="" />',
        '<span icon="ghost">x</span>',
        '<Card title="No icon" />',
      ].join("\n"),
    ]);
    expect(entriesOf(module)).toEqual(['"lightbulb": lucide.Lightbulb,']);
  });

  it("is deterministic", () => {
    const texts = ['<Card icon="zap" />', '<Card icon="rocket" />'];
    expect(docsIconsModule(texts)).toBe(docsIconsModule([...texts].reverse()));
  });
});
