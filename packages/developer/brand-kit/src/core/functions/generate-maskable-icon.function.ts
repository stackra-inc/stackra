/**
 * Stackra file contract:
 * Purpose: `generateMaskableIcon`, the `maskable_icon` output: the web manifest's maskable icon (the kit's
 *          `maskable.svg`, else the app icon, which is full bleed) and its monochrome icon (the adaptive monochrome
 *          source, else the adaptive monochrome layer, else the foreground, as a white silhouette: browsers read only
 *          its alpha), both 512 x 512.
 * Boundary: pure apart from the renderer port.
 * Runtime: node
 * Governing contract: ADR 0441 (as amended: the app asset kit); web.dev maskable icons; MDN manifest icons.
 */
import { BrandOutput } from "#contracts/enums/brand-output.enum";
import type { GeneratedFile } from "#contracts/types/generated-file.type";
import type { KitInput } from "#contracts/types/kit-input.type";
import type { SvgRenderer } from "#contracts/types/svg-renderer.type";
import { BRAND_SIZES } from "#core/constants/brand-sizes.constant";
import { KIT_SOURCES } from "#core/constants/kit-sources.constant";
import { ASSET_DEFAULTS } from "#core/constants/asset-defaults.constant";
import { composeSquare } from "#core/functions/compose-square.function";
import { sourceSvg } from "#core/functions/source-svg.function";

/**
 * The maskable and monochrome web icons.
 *
 * @example
 * const files = await generateMaskableIcon(input, render);
 */
export async function generateMaskableIcon(
  input: KitInput,
  render: SvgRenderer,
): Promise<GeneratedFile[]> {
  const { maskable, monochrome, size } = BRAND_SIZES.maskable;
  const full = sourceSvg(input, KIT_SOURCES.maskable, KIT_SOURCES.appIconLight);
  const layer = sourceSvg(
    input,
    KIT_SOURCES.monochrome,
    KIT_SOURCES.adaptiveMonochrome,
    KIT_SOURCES.adaptiveForeground,
  );
  // The source is already padded (an app run composes `monochrome` at `padding.monochrome`), so it fills the square.
  const mono = composeSquare({ size, art: layer, share: 1, silhouette: ASSET_DEFAULTS.monochrome });
  return [
    { path: maskable, output: BrandOutput.MaskableIcon, bytes: await render(full, size) },
    { path: monochrome, output: BrandOutput.MaskableIcon, bytes: await render(mono, size) },
  ];
}
