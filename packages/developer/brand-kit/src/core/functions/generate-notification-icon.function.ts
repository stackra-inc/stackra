/**
 * Stackra file contract:
 * Purpose: `generateNotificationIcon`, the `notification_icon` output: Android's notification icon (96 x 96, the
 *          monochrome source, else the adaptive layers, as an all-white silhouette on transparent, which Android
 *          requires) and `notification-icon.json` with the tint colour Expo's notifications plugin takes (the icon
 *          background, else the theme's accent).
 * Boundary: pure apart from the renderer port.
 * Runtime: node
 * Governing contract: ADR 0441 (as amended: the app asset kit); Expo notifications config plugin.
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
 * The notification icon and its tint.
 *
 * @example
 * const files = await generateNotificationIcon(input, render);
 */
export async function generateNotificationIcon(
  input: KitInput,
  render: SvgRenderer,
): Promise<GeneratedFile[]> {
  const { path, settings, size } = BRAND_SIZES.notification;
  // An app run composes `monochrome` at `padding.monochrome` (0.83, the status bar's 20 of 24 dp).
  const layer = sourceSvg(
    input,
    KIT_SOURCES.monochrome,
    KIT_SOURCES.adaptiveMonochrome,
    KIT_SOURCES.adaptiveForeground,
  );
  const icon = composeSquare({ size, art: layer, share: 1, silhouette: ASSET_DEFAULTS.monochrome });
  const tint = { color: input.iconBackground ?? input.theme.colors.accent.hexLight };
  return [
    { path, output: BrandOutput.NotificationIcon, bytes: await render(icon, size) },
    {
      path: settings,
      output: BrandOutput.NotificationIcon,
      bytes: new TextEncoder().encode(`${JSON.stringify(tint, null, 2)}\n`),
    },
  ];
}
