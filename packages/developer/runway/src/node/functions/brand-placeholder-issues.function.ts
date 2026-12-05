/**
 * Stackra file contract:
 * Purpose: `brandPlaceholderIssues(repository, environment)`, the production release gate of the app asset kit
 *          (decision D6): a production build refuses while any file of the app asset manifest was made from a Stackra
 *          placeholder (the Stackra marks may not name a product), and while `brand.yaml` exists but the manifest
 *          does not (`stackra assets sync` was never run, so nothing proves the slots are the app's own). Dev,
 *          preview and staging return no issue: there the doctor warns instead.
 * Boundary: reads two files and writes nothing; it reads the manifest as data, so Runway takes no dependency on the
 *           brand kit. A repository without `brand.yaml` (an app made before 0.34.0) is never refused.
 * Runtime: node
 * Governing contract: ADR 0441 (as amended: the app asset kit, decision D6); ADR 0024 (decision 2).
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { RunwayEnvironment } from "#core/enums/runway-environment.enum";
import type { RunwayIssue } from "#core/types/runway-issue.type";
import { BRAND_RELEASE_SETTINGS } from "#node/constants/brand-release-settings.constant";

/**
 * The issues that refuse a production release of the repository at `repository`.
 *
 * @example
 * issues.push(...brandPlaceholderIssues(repository, request.environment));
 */
export function brandPlaceholderIssues(
  repository: string,
  environment: RunwayEnvironment,
): RunwayIssue[] {
  if (environment !== RunwayEnvironment.Production) return [];
  if (!existsSync(join(repository, BRAND_RELEASE_SETTINGS.brandFile))) return [];
  const file = join(repository, BRAND_RELEASE_SETTINGS.manifest);
  if (!existsSync(file))
    return [
      {
        path: BRAND_RELEASE_SETTINGS.brandFile,
        message: `No ${BRAND_RELEASE_SETTINGS.manifest}: run stackra assets sync before a production release`,
      },
    ];
  let files: unknown;
  try {
    files = (JSON.parse(readFileSync(file, "utf8")) as { files?: unknown }).files;
  } catch {
    return [
      { path: BRAND_RELEASE_SETTINGS.manifest, message: "Not JSON: run stackra assets sync" },
    ];
  }
  const placeholders = (Array.isArray(files) ? files : [])
    .filter(
      (entry): entry is { path: string } =>
        typeof entry === "object" &&
        entry !== null &&
        (entry as { placeholder?: unknown }).placeholder === true &&
        typeof (entry as { path?: unknown }).path === "string",
    )
    .map((entry) => entry.path);
  if (placeholders.length === 0) return [];
  return [
    {
      path: BRAND_RELEASE_SETTINGS.brandFile,
      message: `A production release refuses the Stackra placeholders: ${placeholders.length} file(s) are still made from them (${placeholders.slice(0, 5).join(", ")}${placeholders.length > 5 ? ", …" : ""}). Replace the sources in assets/brand/ (stackra assets list names each slot), then run stackra assets sync`,
    },
  ];
}
