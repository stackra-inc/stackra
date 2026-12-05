/**
 * Stackra file contract:
 * Purpose: `expoIconPlaceholderFindings(configDir)`, the second half of the mobile release gate while the Expo config
 *          is not yet pointed at the app asset kit's files: the icon, adaptive-icon, splash and notification images the
 *          app's Expo config names, each hashed and refused when it is a known Stackra placeholder
 *          (`PLACEHOLDER_HASHES`). So replacing `assets/brand/mark.svg` cannot pass the gate while EAS still builds
 *          with the template's Stackra tile.
 * Boundary: reads JSON only, never runs code: `app.json` (its `expo` block, or the whole file). A config written as
 *           `app.config.ts` or `.js` is not executed; its `app.json` is read instead, so an image named only in code is
 *           not seen (a known limit, in the README). Paths resolve against `configDir`; a missing file is skipped (the
 *           build reports it). No config, no finding.
 * Runtime: node
 * Governing contract: ADR 0441 (as amended: the app asset kit, decision D6).
 */
import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";

import type { BrandCheckIssue } from "#contracts/types/brand-check-issue.type";
import { isPlaceholder } from "#core/functions/is-placeholder.function";

/** A plain object, or an empty one. */
const block = (value: unknown): Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};

/** Every string under `value` (an `ios.icon` may be one path or `{ light, dark, tinted }`). */
const strings = (value: unknown): string[] =>
  typeof value === "string" ? [value] : Object.values(block(value)).flatMap(strings);

/** The image paths an Expo config names: app and per-platform icons, adaptive layers, splash and notification icon. */
function imagePaths(expo: Record<string, unknown>): string[] {
  const ios = block(expo["ios"]);
  const android = block(expo["android"]);
  const adaptive = block(android["adaptiveIcon"]);
  const plugins = Array.isArray(expo["plugins"]) ? expo["plugins"] : [];
  // The splash and notifications plugins take their images in their options: ["expo-splash-screen", { image }].
  const pluginImages = plugins.flatMap((plugin) => {
    if (!Array.isArray(plugin)) return [];
    const options = block(plugin[1]);
    return [options["image"], options["icon"], block(options["dark"])["image"]];
  });
  return [
    expo["icon"],
    ...strings(ios["icon"]),
    android["icon"],
    adaptive["foregroundImage"],
    adaptive["monochromeImage"],
    adaptive["backgroundImage"],
    block(expo["splash"])["image"],
    block(expo["notification"])["icon"],
    ...pluginImages,
  ].filter((path): path is string => typeof path === "string" && path.length > 0);
}

/**
 * The Stackra placeholders the Expo config in `configDir` points at.
 *
 * @example
 * const findings = expoIconPlaceholderFindings(".stackra/mobile/app");
 */
export function expoIconPlaceholderFindings(configDir: string): BrandCheckIssue[] {
  const file = join(configDir, "app.json");
  if (!existsSync(file)) return [];
  let config: unknown;
  try {
    config = JSON.parse(readFileSync(file, "utf8"));
  } catch {
    return [
      {
        code: "expo_config_invalid",
        path: file,
        message: `${file} is not JSON; the icons cannot be checked`,
      },
    ];
  }
  const expo = block(config)["expo"] === undefined ? block(config) : block(block(config)["expo"]);
  const findings: BrandCheckIssue[] = [];
  for (const path of new Set(imagePaths(expo))) {
    const full = resolve(configDir, path);
    if (!existsSync(full)) continue;
    if (isPlaceholder(full, new Uint8Array(readFileSync(full))))
      findings.push({
        code: "expo_placeholder_icon",
        path: full,
        message: `the Expo config's ${path} is still the Stackra placeholder, and the build ships it; replace that image (until the Expo config reads .stackra/brand/app)`,
      });
  }
  return findings;
}
