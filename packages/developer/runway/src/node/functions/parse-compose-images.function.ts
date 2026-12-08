/**
 * Stackra file contract:
 * Purpose: `parseComposeImages(text)`, the images a given `--image` names (R4-H2, STA-3273): `<member>=<image>,…` for
 *          an app of several members, each member's image by member key, or one image for an app of one member. The
 *          first member's image is also `image`, the one the migrate one-off runs. `formatComposeImages` writes the same
 *          text back, so a rollback re-runs a recorded deploy through the same path as a given `--image`.
 * Boundary: pure; it checks the form only. Whether the names are this build's members, and whether one image may
 *           run the app, is the plan's (`composeDeployOf`).
 * Runtime: node
 * Governing contract: the 2026-12-04 loop 1 plan, step 10; STA-2910 (a deploy pins its image); STA-3273.
 */
import { RunwayUnresolvedError } from "#core/errors/runway-unresolved.error";
import type { ComposeImages } from "#node/types/compose-images.type";

/**
 * The images `text` names.
 *
 * @param text - a given `--image`: one image, or `<member>=<image>,…`.
 * @throws RunwayUnresolvedError when an entry of the map has no member or no image, or a member is named twice.
 * @example
 * parseComposeImages("digest=sha256:aa,example=sha256:bb");
 * // { image: "sha256:aa", members: { digest: "sha256:aa", example: "sha256:bb" } }
 */
export function parseComposeImages(text: string): ComposeImages {
  if (!text.includes("=")) return { image: text.trim() };
  const members: Record<string, string> = {};
  for (const entry of text.split(",")) {
    const [member, image, extra] = entry.split("=").map((part) => part.trim());
    if (!member || !image || extra !== undefined)
      throw new RunwayUnresolvedError(
        `--image "${entry}" is not <member>=<image>: name each member's image, separated by commas`,
      );
    if (members[member] !== undefined)
      throw new RunwayUnresolvedError(`--image names the member ${member} twice`);
    members[member] = image;
  }
  const [first] = Object.values(members);
  return { image: first ?? text, members };
}
