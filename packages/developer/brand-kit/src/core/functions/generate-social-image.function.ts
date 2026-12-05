/**
 * Stackra file contract:
 * Purpose: `generateSocialImage`, the `social_image` output: the default Open Graph image (1200 x 630) and the GitHub
 *          social preview (1280 x 640). A kit's finished `social.svg` covers the card, cropped to each ratio; without
 *          one the card is the light logo centred on the theme's light background.
 * Boundary: pure apart from the renderer port. No text is set (no fonts): the logo carries the name.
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

/**
 * The social images.
 *
 * @example
 * const files = await generateSocialImage(input, render);
 */
export async function generateSocialImage(
  input: KitInput,
  render: SvgRenderer,
): Promise<GeneratedFile[]> {
  const finished = input.sources.has(KIT_SOURCES.social);
  const art = sourceSvg(input, KIT_SOURCES.social, KIT_SOURCES.logoLight);
  const background = input.theme.colors.background.hexLight;
  const out: GeneratedFile[] = [];
  for (const { path, width, height } of BRAND_SIZES.social) {
    const card = composeCard({ width, height, background, art, fit: finished ? "cover" : "meet" });
    out.push({ path, output: BrandOutput.SocialImage, bytes: await render(card, width) });
  }
  return out;
}
