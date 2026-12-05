/**
 * Stackra file contract:
 * Purpose: `composeServiceImagesOf(context, override?)`, the last build's image of each service member (`image.json`'s
 *          `services`, by id), which the render and the smoke use when the build made one image per member, so each
 *          member runs in its own process (STA-3273).
 * Boundary: reads the environment's folder only. A given or pinned image hosts every member, as before, so then it
 *           answers undefined, as it does for a build that made one image.
 * Runtime: node
 * Governing contract: the 2026-12-04 loop 1 plan, step 10; STA-3273.
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { COMPOSE_DEPLOY } from "#core/constants/compose-deploy.constant";
import type { ComposeContext } from "#node/types/compose-context.type";

/**
 * The last build's image of each service member, by id, when the build made one per member and no image is given or
 * pinned (a pinned or given image hosts every member, as before); undefined otherwise.
 *
 * @example
 * composeServiceImagesOf(context); // { digest: "sha256:…", example: "sha256:…" }
 */
export function composeServiceImagesOf(
  context: Pick<ComposeContext, "deployDir">,
  override?: string,
): Readonly<Record<string, string>> | undefined {
  if (override !== undefined && override !== "") return undefined;
  if (existsSync(join(context.deployDir, COMPOSE_DEPLOY.pinFile))) return undefined;
  const path = join(context.deployDir, COMPOSE_DEPLOY.imageFile);
  if (!existsSync(path)) return undefined;
  const services = (
    JSON.parse(readFileSync(path, "utf8")) as { services?: Record<string, { id?: unknown }> }
  ).services;
  if (services === undefined) return undefined;
  return Object.fromEntries(
    Object.entries(services).flatMap(([member, image]) =>
      typeof image.id === "string" ? [[member, image.id]] : [],
    ),
  );
}
