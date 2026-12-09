/**
 * Stackra file contract:
 * Purpose: `formatComposeImages(images)`, the `--image` text of a set of images (R4-H2, STA-3273): `<member>=<image>,…`
 *          with one image per member, else the one image. `parseComposeImages` reads it back, so a rollback to a
 *          recorded deploy takes the same path as an `--image` an operator gives.
 * Boundary: pure.
 * Runtime: node
 * Governing contract: the 2026-12-04 loop 1 plan, step 10 (review M8: rollback); STA-3273.
 */
import type { ComposeImages } from "#node/types/compose-images.type";

/**
 * The `--image` text of `images`.
 *
 * @example
 * formatComposeImages({ image: "sha256:aa", members: { digest: "sha256:aa", example: "sha256:bb" } });
 * // "digest=sha256:aa,example=sha256:bb"
 */
export function formatComposeImages(images: ComposeImages): string {
  return images.members === undefined
    ? images.image
    : Object.entries(images.members)
        .map(([member, image]) => `${member}=${image}`)
        .join(",");
}
