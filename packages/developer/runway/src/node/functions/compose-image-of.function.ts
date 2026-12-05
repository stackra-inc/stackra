/**
 * Stackra file contract:
 * Purpose: `composeImageOf(context, override?)`, the app image an environment's Compose commands use (review M5), in
 *          this order: the `--image` the command was given (which `render` also records in `pin.json`), the image
 *          pinned by an earlier `render --image` (`pin.json`), then the last image `build` recorded (`image.json`).
 *          So `up` and `smoke` keep a registry image pinned with `render --image` until the next pin or build.
 * Boundary: reads the environment's folder only; returns undefined when no image is known. `build` removes `pin.json`,
 *           since a new build supersedes an older pin.`composeServiceImagesOf` answers the last build's per-member images.
 * Runtime: node
 * Governing contract: the 2026-12-04 loop 1 plan, step 10; STA-2910 (a deploy pins its image).
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { COMPOSE_DEPLOY } from "#core/constants/compose-deploy.constant";
import type { ComposeContext } from "#node/types/compose-context.type";

/** The `image` (pin) or `id` (build record) field of a JSON file in the folder, when the file exists. */
function field(folder: string, file: string, name: "image" | "id"): string | undefined {
  const path = join(folder, file);
  if (!existsSync(path)) return undefined;
  const value = (JSON.parse(readFileSync(path, "utf8")) as Record<string, unknown>)[name];
  return typeof value === "string" && value !== "" ? value : undefined;
}

/**
 * The image to run.
 *
 * @param context - the Compose context (`readComposeContext`).
 * @param override - an image the command was given (`--image`).
 * @example
 * composeImageOf(context); // "sha256:…" (the last build), or the image `render --image` pinned
 */
export function composeImageOf(
  context: Pick<ComposeContext, "deployDir">,
  override?: string,
): string | undefined {
  if (override !== undefined && override !== "") return override;
  return (
    field(context.deployDir, COMPOSE_DEPLOY.pinFile, "image") ??
    field(context.deployDir, COMPOSE_DEPLOY.imageFile, "id")
  );
}
