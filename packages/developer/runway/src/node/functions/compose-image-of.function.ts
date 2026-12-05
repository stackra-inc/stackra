/**
 * Stackra file contract:
 * Purpose: `composeImageOf(context, override?)`, the one image an environment's Compose commands name first (review
 *          M5): the image of an app of one member, or the first member's image (the one the migrate one-off runs) of an
 *          app of several, from the `--image` given, the pin (`pin.json`), or the last build (`image.json`), in that
 *          order (`composeImagesOf`, which answers every member's image too, R4-H2).
 * Boundary: reads the environment's folder only; returns undefined when no image is known.
 * Runtime: node
 * Governing contract: the 2026-12-04 loop 1 plan, step 10; STA-2910 (a deploy pins its image); STA-3273.
 */
import { composeImagesOf } from "#node/functions/compose-images-of.function";
import type { ComposeContext } from "#node/types/compose-context.type";

/**
 * The first image to run.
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
  return composeImagesOf(context, override)?.image;
}
