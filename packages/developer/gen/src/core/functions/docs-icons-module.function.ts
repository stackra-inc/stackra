/**
 * Stackra file contract:
 * Purpose: `docsIconsModule`, the `app/icons.ts` of a generated Fumadocs site: the icon registry the site's MDX map
 *          (`MDX_COMPONENTS_TEMPLATE`) hands to `@stackra/icons`' `IconRegistryProvider`, so a `<Card icon="rocket">`
 *          draws its icon through the design system's `Icon`. It holds exactly the Lucide icons the pages and snippets
 *          name in an `icon="..."` attribute of a component tag, plus the icons the MDX map itself names (the Tip
 *          callout's `lightbulb`), each imported from `@stackra/icons/react/lucide-icons` by its component name.
 * Boundary: pure and deterministic: names sorted, each once. It reads the prose it is given and never the file
 *           system; the caller blanks code first (`emitDocsSite`'s `proseOf`), so an `icon=` shown in a code block is
 *           not imported. Only Lucide-shaped names (lower-case kebab words: `git-fork`, `grid-2x2`) are kept, so a
 *           Font Awesome class list or a custom `module::icon` key is left out rather than written as a broken
 *           import. A kebab name Lucide does not have (Font Awesome's `sitemap`) still reaches the module: the
 *           namespace member is then undefined, the bundler warns, and `Icon` draws nothing, as for any unregistered
 *           name, instead of failing the build.
 * Runtime: isomorphic
 * Governing contract: ADR 0514 (decision 10: the transitional Mintlify component map); ADR 0303 (decision 10: an
 *                     app registers only the icons it uses; the whole Lucide set is about 180 KB gzipped on web);
 *                     ADR 0183 (budgets); STA-3788 (docs cards and callouts drawn with Stackra UI).
 */

/** An `icon="name"` (or `icon='name'`) attribute on a capitalised (component) tag, before the tag closes. */
const ICON_ATTRIBUTE = /<[A-Z][\w$.]*(?=[\s/>])[^<>]*?\sicon=(["'])([^"'<>]*)\1/g;

/** A Lucide icon name: lower-case words and digits joined by single hyphens. */
const LUCIDE_NAME = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;

/** The icons the MDX map names itself, whatever the pages use: the Tip callout (and Fumadocs' `idea`) draw a bulb. */
// oxlint-disable-next-line stackra/no-raw-key-literal -- reason: a Lucide icon name the generated MDX map draws, not a Stackra icon key
const MAP_ICONS: readonly string[] = ["lightbulb"];

/**
 * The Lucide names whose component name breaks the usual rule (a capital after each hyphen and after a digit), as
 * `lucide-react` exports them: `Grid3x2` and `Printer3d`, where `grid-2x2` is `Grid2X2` and `axis-3d` is `Axis3D`.
 */
const IRREGULAR: Readonly<Record<string, string>> = Object.freeze({
  "grid-3x2": "Grid3x2",
  "printer-3d": "Printer3d",
});

/**
 * The `lucide-react` component name of a Lucide icon name: each word capitalised, and a letter right after a digit
 * too (`git-fork` is `GitFork`, `arrow-down-0-1` is `ArrowDown01`, `axis-3d` is `Axis3D`), apart from the irregular
 * few above.
 *
 * @param name - a Lucide icon name (`book-open-text`).
 */
function componentOf(name: string): string {
  return (
    IRREGULAR[name] ??
    name
      .replaceAll(
        /(?:^|-)([a-z])|(?<=\d)([a-z])/g,
        (_match, word: string | undefined, digit: string) => (word ?? digit).toUpperCase(),
      )
      .replaceAll("-", "")
  );
}

/**
 * The icon names `texts` use on component tags, with the map's own, sorted and each once.
 *
 * @param texts - the pages and snippets, code already blanked out.
 */
function iconNamesOf(texts: readonly string[]): readonly string[] {
  const names = new Set<string>(MAP_ICONS);
  for (const text of texts)
    for (const match of text.matchAll(ICON_ATTRIBUTE)) {
      const name = match[2] ?? "";
      if (LUCIDE_NAME.test(name)) names.add(name);
    }
  // oxlint-disable-next-line unicorn/no-array-sort -- sorts an array built here, which nothing else holds; toSorted is ES2023 and the base lib is ES2022
  return [...names].sort();
}

/**
 * The text of `app/icons.ts`: a frozen registry from each icon name the pages use to its Lucide component, imported
 * through the namespace of `@stackra/icons/react/lucide-icons`, so the bundle keeps only the components named here.
 *
 * @param texts - the pages and snippets, code already blanked out.
 * @example
 * docsIconsModule(['<Card title="Start" icon="rocket">']);
 * // import * as lucide from "@stackra/icons/react/lucide-icons"; ... rocket: lucide.Rocket, ...
 */
export function docsIconsModule(texts: readonly string[]): string {
  const entries = iconNamesOf(texts).map(
    (name) => `  ${JSON.stringify(name)}: lucide.${componentOf(name)},`,
  );
  return [
    "/**",
    ' * The icons the pages name (`<Card icon="...">`) and the MDX map draws, by Lucide name, for the design system\'s',
    " * `Icon` (through `IconRegistryProvider` in `mdx-components.tsx`). Only these reach the bundle.",
    " */",
    'import * as lucide from "@stackra/icons/react/lucide-icons";',
    "",
    "export const DOCS_ICONS = Object.freeze({",
    ...entries,
    "});",
    "",
  ].join("\n");
}
