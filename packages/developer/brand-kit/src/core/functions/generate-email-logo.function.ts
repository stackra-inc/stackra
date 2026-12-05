/**
 * Stackra file contract:
 * Purpose: `generateEmailLogo`, the `email_logo` output: the light logo as PNG at each `BRAND_SIZES.email` width
 *          (400 and 800), its aspect ratio kept. Emails never get SVG (`@stackra/branding`: an SVG can run script in
 *          a PDF engine or a mail client).
 * Boundary: pure apart from the renderer port.
 * Runtime: node
 * Governing contract: ADR 0441 (as amended: the app asset kit).
 */
import { BrandOutput } from "#contracts/enums/brand-output.enum";
import type { GeneratedFile } from "#contracts/types/generated-file.type";
import type { KitInput } from "#contracts/types/kit-input.type";
import type { SvgRenderer } from "#contracts/types/svg-renderer.type";
import { BRAND_SIZES } from "#core/constants/brand-sizes.constant";
import { KIT_SOURCES } from "#core/constants/kit-sources.constant";
import { sourceSvg } from "#core/functions/source-svg.function";

/**
 * The email logos.
 *
 * @example
 * const files = await generateEmailLogo(input, render);
 */
export async function generateEmailLogo(
  input: KitInput,
  render: SvgRenderer,
): Promise<GeneratedFile[]> {
  const logo = sourceSvg(input, KIT_SOURCES.logoLight);
  const out: GeneratedFile[] = [];
  for (const { path, size } of BRAND_SIZES.email)
    out.push({ path, output: BrandOutput.EmailLogo, bytes: await render(logo, size) });
  return out;
}
