/**
 * Stackra file contract:
 * Purpose: `generateBrand`, every file of the selected outputs, sorted by path; it refuses an output whose required
 *          kit sources (`OUTPUT_SOURCES`) are missing.
 * Boundary: pure apart from the renderer port; the dispatch table maps each `BrandOutput` to its generator (the app
 *           asset kit's six outputs included).
 * Runtime: node
 * Governing contract: ADR 0441 (as amended: deterministic output).
 */
import { BrandOutput } from "#contracts/enums/brand-output.enum";
import type { GeneratedFile } from "#contracts/types/generated-file.type";
import type { KitInput } from "#contracts/types/kit-input.type";
import type { SvgRenderer } from "#contracts/types/svg-renderer.type";
import { InvalidBrandKitError } from "#core/errors/invalid-brand-kit.error";
import { generateAdaptiveIcon } from "#core/functions/generate-adaptive-icon.function";
import { generateAppIcons } from "#core/functions/generate-app-icons.function";
import { generateDesktopIcons } from "#core/functions/generate-desktop-icons.function";
import { generateEmailLogo } from "#core/functions/generate-email-logo.function";
import { generateFavicons } from "#core/functions/generate-favicons.function";
import { generateHerouiCss } from "#core/functions/generate-heroui-css.function";
import { generateMaskableIcon } from "#core/functions/generate-maskable-icon.function";
import { generateNotificationIcon } from "#core/functions/generate-notification-icon.function";
import { generateReadmeBanner } from "#core/functions/generate-readme-banner.function";
import { generateSocialImage } from "#core/functions/generate-social-image.function";
import { generateSplash } from "#core/functions/generate-splash.function";
import { generateStoreFrames } from "#core/functions/generate-store-frames.function";
import { generateTokens } from "#core/functions/generate-tokens.function";
import { generateWebManifest } from "#core/functions/generate-web-manifest.function";
import { missingSources } from "#core/functions/missing-sources.function";
import type { BrandGenerator } from "#core/types/brand-generator.type";

const GENERATORS: Readonly<Record<BrandOutput, BrandGenerator>> = {
  [BrandOutput.Tokens]: generateTokens,
  [BrandOutput.HerouiCss]: generateHerouiCss,
  [BrandOutput.AppIcon]: generateAppIcons,
  [BrandOutput.AdaptiveIcon]: generateAdaptiveIcon,
  [BrandOutput.Splash]: generateSplash,
  [BrandOutput.Favicon]: generateFavicons,
  [BrandOutput.WebManifest]: generateWebManifest,
  [BrandOutput.StoreFrame]: generateStoreFrames,
  [BrandOutput.MaskableIcon]: generateMaskableIcon,
  [BrandOutput.NotificationIcon]: generateNotificationIcon,
  [BrandOutput.EmailLogo]: generateEmailLogo,
  [BrandOutput.SocialImage]: generateSocialImage,
  [BrandOutput.ReadmeBanner]: generateReadmeBanner,
  [BrandOutput.DesktopIcon]: generateDesktopIcons,
};

/**
 * Every file of `outputs`, sorted by path.
 *
 * @example
 * const files = await generateBrand(input, Enum.values(BrandOutput), render);
 * @throws InvalidBrandKitError when an output's required source is missing (`--check` reports these instead).
 */
export async function generateBrand(
  input: KitInput,
  outputs: readonly BrandOutput[],
  render: SvgRenderer,
): Promise<GeneratedFile[]> {
  const missing = [...new Set(outputs.flatMap((output) => missingSources(input, output)))];
  if (missing.length > 0) throw new InvalidBrandKitError(missing.map((path) => `missing ${path}`));
  const files: GeneratedFile[] = [];
  // Each generator sees the run's outputs (the web manifest lists the maskable icons only when they are made).
  const run = { ...input, outputs: [...new Set(outputs)] };
  for (const output of run.outputs) files.push(...(await GENERATORS[output](run, render)));
  // oxlint-disable-next-line unicorn/no-array-sort -- sorts an array built here, which nothing else holds; toSorted is ES2023 and the base lib is ES2022
  return files.sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));
}
