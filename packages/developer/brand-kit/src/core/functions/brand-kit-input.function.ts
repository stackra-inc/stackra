/**
 * Stackra file contract:
 * Purpose: `brandKitInput(declaration, files, declarationBytes)`, the virtual kit an app run renders: every kit source
 *          the generators read (`KIT_SOURCES` paths), composed from `brand.yaml`'s mark, mono mark, logo, overrides,
 *          colours and padding; the theme (Stackra's, with `colors.background` and `colors.theme` laid over it); the
 *          adaptive background (`colors.brand`); and one input hash over the declaration and every file read. So one
 *          set of generators serves a Figentra family kit and an app.
 * Boundary: pure apart from hashing; reads no file (`files` holds the bytes, keyed `assets/brand/`-relative). A role
 *           whose file is not in `files` leaves its kit source out, and `generateBrand` then refuses the outputs that
 *           need it.
 * Runtime: node
 * Governing contract: ADR 0441 (as amended: the app asset kit, decisions D1, D2 and D9).
 */
import { STACKRA_THEME } from "@stackra/tokens";
import type { Theme } from "@stackra/tokens/contracts";

import type { BrandDeclaration } from "#contracts/types/brand-declaration.type";
import type { KitInput } from "#contracts/types/kit-input.type";
import type { SourceRole } from "#contracts/types/source-role.type";
import { ASSET_DEFAULTS } from "#core/constants/asset-defaults.constant";
import { KIT_SOURCES } from "#core/constants/kit-sources.constant";
import { composeSquare } from "#core/functions/compose-square.function";
import { declaredFile } from "#core/functions/declared-file.function";
import { sha256Hex } from "#core/functions/sha256-hex.function";
import { sourceAsSvg } from "#core/functions/source-as-svg.function";

/** The canvas side of composed icons, in user units (the renderer scales to each slot's pixels). */
const ICON = 1024;
/** The Android adaptive canvas: 108 dp. */
const ADAPTIVE = 108;

/**
 * The kit input of one app.
 *
 * @example
 * const input = brandKitInput(declaration, new Map([["mark.svg", bytes]]), yamlBytes);
 */
export function brandKitInput(
  declaration: BrandDeclaration,
  files: ReadonlyMap<string, Uint8Array>,
  declarationBytes: Uint8Array,
): KitInput {
  const { colors } = declaration;
  const padding = { ...ASSET_DEFAULTS.padding, ...declaration.padding };
  const background = colors.background ?? ASSET_DEFAULTS.background;
  // A role's source as SVG text, when its file was read.
  const svg = (role: SourceRole): string | undefined => {
    const file = declaredFile(declaration, role);
    const bytes = file === undefined ? undefined : files.get(file);
    return file === undefined || bytes === undefined ? undefined : sourceAsSvg(file, bytes);
  };
  const mark = svg("mark");
  const mono = svg("markMono");
  const splash = svg("splash");
  const sources = new Map<string, string>();
  const put = (path: string, text: string | undefined) => {
    if (text !== undefined) sources.set(path, text);
  };
  if (mark !== undefined) {
    // A finished app icon fills the canvas as given; otherwise the mark sits on `colors.brand`.
    const appIcon = declaration.overrides?.appIcon
      ? composeSquare({ size: ICON, art: svg("appIcon") ?? mark, share: 1 })
      : composeSquare({ size: ICON, art: mark, share: padding.appIcon, background: colors.brand });
    put(KIT_SOURCES.appIconLight, appIcon);
    put(KIT_SOURCES.favicon, appIcon);
    put(
      KIT_SOURCES.appIconDark,
      composeSquare({ size: ICON, art: mark, share: padding.appIcon, background: background.dark }),
    );
    put(
      KIT_SOURCES.adaptiveForeground,
      composeSquare({ size: ADAPTIVE, art: mark, share: padding.adaptive }),
    );
    // Maskable: full bleed on `colors.brand`, the mark inside the safe circle (0.55 of the side fits radius 40 %).
    put(
      KIT_SOURCES.maskable,
      composeSquare({ size: ICON, art: mark, share: padding.adaptive, background: colors.brand }),
    );
  }
  if (mono !== undefined) {
    put(
      KIT_SOURCES.monochrome,
      composeSquare({
        size: ICON,
        art: mono,
        share: padding.monochrome,
        silhouette: ASSET_DEFAULTS.monochrome,
      }),
    );
    put(
      KIT_SOURCES.adaptiveMonochrome,
      composeSquare({
        size: ADAPTIVE,
        art: mono,
        share: padding.adaptive,
        silhouette: ASSET_DEFAULTS.monochrome,
      }),
    );
  }
  if (splash !== undefined) {
    const art = composeSquare({ size: ICON, art: splash, share: padding.splash });
    put(KIT_SOURCES.splashLight, art);
    put(KIT_SOURCES.splashDark, art);
  }
  put(KIT_SOURCES.logoLight, svg("logo"));
  put(KIT_SOURCES.logoDark, svg("logoDark"));
  if (declaration.overrides?.social) put(KIT_SOURCES.social, svg("social"));
  // The colours stand in for the kit theme file, so the outputs that read the theme are ready.
  put(KIT_SOURCES.theme, JSON.stringify({ colors: { ...colors, background } }));

  const base = STACKRA_THEME;
  const theme: Theme = {
    ...base,
    colors: {
      ...base.colors,
      background: {
        ...base.colors.background,
        hexLight: background.light,
        hexDark: background.dark,
      },
      accent: {
        ...base.colors.accent,
        hexLight: colors.theme ?? colors.brand,
        hexDark: colors.theme ?? colors.brand,
      },
    },
  };
  const encoded = new Map(
    [...sources].map(([path, text]) => [path, new TextEncoder().encode(text)] as const),
  );
  const read = [
    `brand.yaml\0${sha256Hex(declarationBytes)}`,
    ...[...files.keys()]
      // oxlint-disable-next-line unicorn/no-array-sort -- sorts an array built here, which nothing else holds; toSorted is ES2023 and the base lib is ES2022
      .sort()
      .map((path) => `${path}\0${sha256Hex(files.get(path) ?? new Uint8Array())}`),
  ];
  return {
    kit: {
      id: "app",
      group: "app",
      status: "approved",
      name: declaration.name,
      line: declaration.name,
      ...(declaration.shortName === undefined ? {} : { shortName: declaration.shortName }),
    },
    theme,
    // oxlint-disable-next-line unicorn/no-array-sort -- sorts an array built here, which nothing else holds; toSorted is ES2023 and the base lib is ES2022
    files: [...encoded.keys()].sort(),
    sources: encoded,
    fonts: [],
    store: [],
    inputHash: sha256Hex(read.join("\n")),
    iconBackground: colors.brand,
  };
}
