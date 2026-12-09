/**
 * Stackra file contract:
 * Purpose: `APP_CSS_TEMPLATE`, the `app/app.css` of a generated Fumadocs site: Tailwind, the Fumadocs neutral theme
 *          and preset, the Stackra design system the MDX map's cards and callouts are drawn with (HeroUI's theme
 *          mapping, its default variables and the Stackra theme `@stackra/tokens/themes/stackra/web.css`, HeroUI's
 *          card and alert rules), the sources Tailwind scans (the site is gitignored, so they are named; the Stackra
 *          Grid's own utility classes are named inline), `theme.css`, the brand colours gen writes from the DocsConfig,
 *          and the contrast corrections that bring the neutral theme and the default code highlighting to WCAG AA
 *          (4.5:1 for body-size text).
 * Boundary: a constant. The Stackra theme only adds to Fumadocs, never restyles it: its variables (and HeroUI's
 *           defaults under them) sit in the `stackra-theme` cascade layer, declared before Tailwind's, so wherever
 *           both name a variable (`--font-sans`, `--radius-lg`, the text sizes) Tailwind's and Fumadocs' value wins
 *           and the Stackra value reaches only the names Fumadocs never sets (`--surface`, `--accent`, `--muted`,
 *           `--radius-card`, ...). HeroUI's card and alert rules go in Tailwind's `components` layer, where they
 *           must be to win over the preflight reset, followed by the two radius rules the Stackra theme gives them
 *           (which stay behind in its lower layer). HeroUI's theme mapping rescales Tailwind's radius scale from
 *           `--radius`; the scale is set back to Tailwind's defaults after it, so Fumadocs' rounded corners keep
 *           their size. The corrections come after every import, so they win over the Fumadocs theme without
 *           `!important`: the light muted text colour, and the code token colours of the default Shiki themes
 *           (github-light, github-dark) that fall under 4.5:1 on the code block background (`--color-fd-card`). A
 *           token is matched by the colour Shiki writes into its inline style (`--shiki-light:#D73A49`), so a token
 *           in any other colour keeps its theme colour.
 * Runtime: isomorphic
 * Governing contract: ADR 0514 (decision 1); STA-2026 (`colors` mapped onto Fumadocs' `--color-fd-*` variables);
 *                     ADR 0183 (decision 2: no serious axe finding); STA-3392 (launch E3, the docs accessibility check);
 *                     ADR 0469 (free HeroUI styles only); ADR 0501 (values come from tokens); STA-3788 (docs cards
 *                     and callouts drawn with Stackra UI).
 */

/** The emitted `app/app.css`. */
export const APP_CSS_TEMPLATE = `/* Declared first, so it is the lowest layer: the Stackra theme's variables lose to any Tailwind or Fumadocs sets. */
@layer stackra-theme;

@import "tailwindcss";
@import "fumadocs-ui/css/neutral.css";
@import "fumadocs-ui/css/preset.css";

/*
 * The Stackra design system the cards and callouts of mdx-components.tsx are drawn with: HeroUI's theme mapping
 * (bg-surface, text-muted, shadow-surface, outline-focus, ...), its default variables and the Stackra theme over them
 * (both in the stackra-theme layer), and HeroUI's card and alert rules (in Tailwind's components layer). Free HeroUI
 * styles only (ADR 0469).
 */
@import "@heroui/styles/themes/shared/theme.css";
@import "@heroui/styles/themes/default/variables.css" layer(stackra-theme);
@import "@stackra/tokens/themes/stackra/web.css" layer(stackra-theme);
@import "@heroui/styles/components/card.css" layer(components);
@import "@heroui/styles/components/alert.css" layer(components);

@import "./theme.css";

@source "./";
@source "../content/";
/*
 * The one set of utility classes a Stackra part of the MDX map writes itself: Grid's (its md gap and its cells allowed
 * to shrink). Card, Alert and Icon write only HeroUI's card and alert classes, styled above. Named here instead of
 * scanning @stackra/ui's built entry, whose classes for every other component would add about 100 KB to the sheet.
 */
@source inline("grid min-w-0 gap-4 [:where(&>*)]:min-w-0");

/*
 * Tailwind's radius scale, as Tailwind ships it. HeroUI's theme mapping above rescales it from --radius (the Stackra
 * theme's 0.25rem would make rounded-xl 6px), which would reshape every Fumadocs corner; the Stackra parts take their
 * radius from --radius-card and --radius-container instead.
 */
@theme inline {
  --radius-xs: 0.125rem;
  --radius-sm: 0.25rem;
  --radius-md: 0.375rem;
  --radius-lg: 0.5rem;
  --radius-xl: 0.75rem;
  --radius-2xl: 1rem;
  --radius-3xl: 1.5rem;
  --radius-4xl: 2rem;
}

/*
 * The Stackra theme's radius for the two HeroUI parts the docs draw (its own rules for them sit in the stackra-theme
 * layer, under HeroUI's in this one).
 */
@layer components {
  .card {
    border-radius: var(--radius-card);
  }
  .alert {
    border-radius: var(--radius-container);
  }
}

/*
 * Contrast corrections (WCAG 2.2 AA, 1.4.3: 4.5:1 for body-size text), checked by the axe suite of the docs site.
 *
 * Muted text in light mode. Fumadocs' neutral theme sets it to hsl(0, 0%, 45.1%), which is 4.1:1 to 4.3:1 on its
 * light backgrounds (96%, 94.7% and the 93% search field), so the sidebar, the table of contents, the page footer and
 * the search field all failed. 38% is 5.4:1 on the darkest of them. ":not(.dark)" keeps Fumadocs' own dark value,
 * which passes, and its darker sidebar override (".dark #nd-sidebar").
 */
:root:not(.dark) {
  --color-fd-muted-foreground: hsl(0, 0%, 38%);
}

/*
 * Code token colours. The default Shiki themes are made for a white (github-light) and a #24292e (github-dark) editor;
 * on the code block background (--color-fd-card: 94.7% light, 9.8% dark) these tokens fall under 4.5:1. Each is
 * replaced by the nearest GitHub palette shade that passes on that background:
 *   light  #D73A49 keyword 4.0:1 -> #B31D28 6.0:1   #22863A tag/name 4.1:1 -> #176F2C 5.6:1
 *          #6A737D comment 4.3:1 -> #57606A 5.7:1   #E36209 variable 3.1:1 -> #953800 6.5:1
 *   dark   #6A737D comment 3.7:1 -> #8B949E 5.7:1
 * ":root:not(.dark)" and ":root.dark" make each rule more specific than Fumadocs' own token rules
 * (".shiki:not(...) code span" and ".dark .shiki:not(...) code span"), and ".shiki span" covers code blocks and
 * highlighted inline code alike.
 */
:root:not(.dark) .shiki span[style*="--shiki-light:#D73A49"] {
  color: #b31d28;
}
:root:not(.dark) .shiki span[style*="--shiki-light:#22863A"] {
  color: #176f2c;
}
:root:not(.dark) .shiki span[style*="--shiki-light:#6A737D"] {
  color: #57606a;
}
:root:not(.dark) .shiki span[style*="--shiki-light:#E36209"] {
  color: #953800;
}
:root.dark .shiki span[style*="--shiki-dark:#6A737D"] {
  color: #8b949e;
}
`;
