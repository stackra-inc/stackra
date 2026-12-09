/**
 * Stackra file contract:
 * Purpose: `composeImagesOf(context, override?)`, the images an environment's Compose commands run (review M5; R4-H2,
 *          STA-3273), in this order: the `--image` the command was given, the images pinned by an earlier `render
 *          --image` or `up --image` (`pin.json`), then the last build (`image.json`). An app of several members runs one
 *          image per member: `--image` then names each one (`<member>=<image>,…`), the pin keeps the map, and the build
 *          record's `services` gives it, by member key. One image given for such an app is answered as given; the plan
 *          refuses it (`compose_image_single`).
 * Boundary: reads the environment's folder only; returns undefined when no image is known. `build` removes `pin.json`,
 *           since a new build supersedes an older pin.
 * Runtime: node
 * Governing contract: the 2026-12-04 loop 1 plan, step 10; STA-2910 (a deploy pins its image); STA-3273.
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { COMPOSE_DEPLOY } from "#core/constants/compose-deploy.constant";
import { parseComposeImages } from "#node/functions/parse-compose-images.function";
import type { ComposeContext } from "#node/types/compose-context.type";
import type { ComposeImages } from "#node/types/compose-images.type";

/** A JSON file of the folder, when it exists. */
function read(folder: string, file: string): Record<string, unknown> | undefined {
  const path = join(folder, file);
  return existsSync(path)
    ? (JSON.parse(readFileSync(path, "utf8")) as Record<string, unknown>)
    : undefined;
}

/** The images of a member map, the first member's as the image; undefined when the map is empty. */
function ofMembers(members: Readonly<Record<string, string>>): ComposeImages | undefined {
  const [first] = Object.values(members);
  return first === undefined ? undefined : { image: first, members };
}

/**
 * The images to run.
 *
 * @param context - the Compose context (`readComposeContext`).
 * @param override - the images the command was given (`--image`: one image, or `<member>=<image>,…`).
 * @throws RunwayUnresolvedError when `override` is not of that form.
 * @example
 * composeImagesOf(context); // { image: "sha256:d…", members: { digest: "sha256:d…", example: "sha256:e…" } }
 * composeImagesOf(context, "digest=sha256:aa,example=sha256:bb"); // the given map
 */
export function composeImagesOf(
  context: Pick<ComposeContext, "deployDir">,
  override?: string,
): ComposeImages | undefined {
  if (override !== undefined && override !== "") return parseComposeImages(override);
  const pin = read(context.deployDir, COMPOSE_DEPLOY.pinFile);
  if (pin !== undefined) {
    const images = pin["images"];
    if (images !== null && typeof images === "object")
      return ofMembers(images as Record<string, string>);
    if (typeof pin["image"] === "string" && pin["image"] !== "") return { image: pin["image"] };
  }
  const built = read(context.deployDir, COMPOSE_DEPLOY.imageFile);
  if (built === undefined) return undefined;
  const services = built["services"] as Record<string, { id?: unknown }> | undefined;
  if (services !== undefined)
    return ofMembers(
      Object.fromEntries(
        Object.entries(services).flatMap(([member, image]) =>
          typeof image.id === "string" ? [[member, image.id]] : [],
        ),
      ),
    );
  return typeof built["id"] === "string" && built["id"] !== "" ? { image: built["id"] } : undefined;
}
