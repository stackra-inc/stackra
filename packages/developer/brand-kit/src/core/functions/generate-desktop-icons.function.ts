/**
 * Stackra file contract:
 * Purpose: `generateDesktopIcons`, the `desktop_icon` output from the light app icon: macOS `icon.icns` (PNG elements
 *          ic07 to ic14, 32 to 1024), Windows `icon.ico` (16 to 256) and the Linux hicolor PNG set (16 to 512, named
 *          `<n>x<n>.png` as electron-builder reads a folder). Each size is rendered once and shared.
 * Boundary: pure apart from the renderer port; `encodeIcns` and `encodeIco` only frame PNGs.
 * Runtime: node
 * Governing contract: ADR 0441 (as amended: the app asset kit, decision D10: desktop icons now, tray and installer
 *                     art later).
 */
import { BrandOutput } from "#contracts/enums/brand-output.enum";
import type { GeneratedFile } from "#contracts/types/generated-file.type";
import type { KitInput } from "#contracts/types/kit-input.type";
import type { SvgRenderer } from "#contracts/types/svg-renderer.type";
import { BRAND_SIZES } from "#core/constants/brand-sizes.constant";
import { KIT_SOURCES } from "#core/constants/kit-sources.constant";
import { encodeIcns } from "#core/functions/encode-icns.function";
import { encodeIco } from "#core/functions/encode-ico.function";
import { sourceSvg } from "#core/functions/source-svg.function";

/**
 * The desktop icon files.
 *
 * @example
 * const files = await generateDesktopIcons(input, render);
 */
export async function generateDesktopIcons(
  input: KitInput,
  render: SvgRenderer,
): Promise<GeneratedFile[]> {
  const icon = sourceSvg(input, KIT_SOURCES.appIconLight);
  const desktop = BRAND_SIZES.desktop;
  const pngs = new Map<number, Uint8Array>();
  const png = async (size: number) => {
    const known = pngs.get(size);
    if (known) return known;
    const bytes = await render(icon, size);
    pngs.set(size, bytes);
    return bytes;
  };
  const elements = [];
  for (const { type, size } of desktop.icnsElements) elements.push({ type, png: await png(size) });
  const images = [];
  for (const size of desktop.icoSizes) images.push({ size, png: await png(size) });
  const out: GeneratedFile[] = [
    { path: desktop.icns, output: BrandOutput.DesktopIcon, bytes: encodeIcns(elements) },
    { path: desktop.ico, output: BrandOutput.DesktopIcon, bytes: encodeIco(images) },
  ];
  for (const size of desktop.linuxSizes)
    out.push({
      path: `${desktop.linux}/${size}x${size}.png`,
      output: BrandOutput.DesktopIcon,
      bytes: await png(size),
    });
  return out;
}
