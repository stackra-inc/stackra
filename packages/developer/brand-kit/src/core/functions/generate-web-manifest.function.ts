/**
 * Stackra file contract:
 * Purpose: `generateWebManifest`, the `web_manifest` output: `web/manifest.webmanifest` (`id`, name and short name
 *          from `kit.json`, theme and background colours from the theme) and the icons it lists. When the same run
 *          makes the `maskable_icon` output (every app run with the web family does), the manifest also lists its
 *          maskable and monochrome icons, each with its own `purpose` (web.dev: never `any maskable`); otherwise it
 *          lists only icons it made.
 * Boundary: pure apart from the renderer port. The manifest's `lang` is English; per-locale manifests are not made.
 * Runtime: isomorphic
 * Governing contract: ADR 0441 (as amended: web manifest).
 */
import { BrandOutput } from "#contracts/enums/brand-output.enum";
import type { GeneratedFile } from "#contracts/types/generated-file.type";
import type { KitInput } from "#contracts/types/kit-input.type";
import type { SvgRenderer } from "#contracts/types/svg-renderer.type";
import { BRAND_SIZES } from "#core/constants/brand-sizes.constant";
import { KIT_SOURCES } from "#core/constants/kit-sources.constant";
import { sourceSvg } from "#core/functions/source-svg.function";

/** The file name of a manifest icon, which sits beside the manifest. */
const fileName = (path: string) => path.slice(path.lastIndexOf("/") + 1);

/**
 * The web manifest and its icons.
 *
 * @example
 * const files = await generateWebManifest(input, render);
 */
export async function generateWebManifest(
  input: KitInput,
  render: SvgRenderer,
): Promise<GeneratedFile[]> {
  const icon = sourceSvg(input, KIT_SOURCES.appIconLight);
  const out: GeneratedFile[] = [];
  for (const { path, size } of BRAND_SIZES.web)
    out.push({ path, output: BrandOutput.WebManifest, bytes: await render(icon, size) });
  const { maskable, monochrome, size } = BRAND_SIZES.maskable;
  const extra = input.outputs?.includes(BrandOutput.MaskableIcon)
    ? [
        {
          src: fileName(maskable),
          sizes: `${size}x${size}`,
          type: "image/png",
          purpose: "maskable",
        },
        {
          src: fileName(monochrome),
          sizes: `${size}x${size}`,
          type: "image/png",
          purpose: "monochrome",
        },
      ]
    : [];
  const manifest = {
    // A stable identity, so a later start_url change does not make browsers see a new app.
    id: "/",
    name: input.kit.name.en,
    short_name: input.kit.shortName?.en ?? input.kit.name.en,
    description: input.kit.line.en,
    lang: "en",
    start_url: "/",
    display: "standalone",
    theme_color: input.theme.colors.accent.hexLight,
    background_color: input.theme.colors.background.hexLight,
    icons: [
      ...BRAND_SIZES.web.map((raster) => ({
        src: fileName(raster.path),
        sizes: `${raster.size}x${raster.size}`,
        type: "image/png",
      })),
      ...extra,
    ],
  };
  out.push({
    path: "web/manifest.webmanifest",
    output: BrandOutput.WebManifest,
    bytes: new TextEncoder().encode(`${JSON.stringify(manifest, null, 2)}\n`),
  });
  return out;
}
