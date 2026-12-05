/**
 * Stackra file contract:
 * Purpose: `generateReadmeBanner`, the `readme_banner` output: the README banner, light (the light logo on the theme's
 *          light background) and dark (the dark logo, else the light one, on the dark background), 2560 x 640 each,
 *          for a README's `<picture>` element.
 * Boundary: pure apart from the renderer port. No text is set: the logo carries the name.
 * Runtime: node
 * Governing contract: ADR 0441 (as amended: the app asset kit, decision D3).
 */
import { BrandOutput } from "#contracts/enums/brand-output.enum";
import type { GeneratedFile } from "#contracts/types/generated-file.type";
import type { KitInput } from "#contracts/types/kit-input.type";
import type { SvgRenderer } from "#contracts/types/svg-renderer.type";
import { BRAND_SIZES } from "#core/constants/brand-sizes.constant";
import { KIT_SOURCES } from "#core/constants/kit-sources.constant";
import { composeCard } from "#core/functions/compose-card.function";
import { sourceSvg } from "#core/functions/source-svg.function";

/** The logo box on a banner: wide and short, so a horizontal logo reads at README width. */
const BOX = { width: 0.4, height: 0.4 };

/**
 * The README banners.
 *
 * @example
 * const files = await generateReadmeBanner(input, render);
 */
export async function generateReadmeBanner(
  input: KitInput,
  render: SvgRenderer,
): Promise<GeneratedFile[]> {
  const { light, dark, width, height } = BRAND_SIZES.banner;
  const background = input.theme.colors.background;
  const card = (art: string, colour: string) =>
    composeCard({ width, height, background: colour, art, fit: "meet", box: BOX });
  const lightCard = card(sourceSvg(input, KIT_SOURCES.logoLight), background.hexLight);
  const darkCard = card(
    sourceSvg(input, KIT_SOURCES.logoDark, KIT_SOURCES.logoLight),
    background.hexDark,
  );
  return [
    { path: light, output: BrandOutput.ReadmeBanner, bytes: await render(lightCard, width) },
    { path: dark, output: BrandOutput.ReadmeBanner, bytes: await render(darkCard, width) },
  ];
}
