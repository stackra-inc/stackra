/**
 * Stackra file contract:
 * Purpose: `composeRollbackImagesOf(context, which)`, the images `up --rollback` runs (review M8; R4-H2, STA-3273):
 *          every member's image of one recorded good `up`, read from the environment's `deploys.jsonl`, so all members
 *          roll back together to that record and each keeps its own image (and so its hosted list and queue
 *          namespace). `which` is `previous` (the record before the last, the deploy that ran before the current one)
 *          or the `at` time of one record, as `deploys.jsonl` prints it. The answer is `--image` text
 *          (`formatComposeImages`), so a rollback takes the same path as an image an operator gives: render pins it,
 *          the smoke boots each member's image, and the plan refuses what it would refuse for a given image.
 * Boundary: reads `deploys.jsonl` only. Throws `RunwayUnresolvedError` when there is no record to roll back to, when no
 *           record has that time, and when an app of several members meets a record written before the per-member
 *           images were recorded (it names one image, which can no longer run such an app).
 * Runtime: node
 * Governing contract: the 2026-12-04 loop 1 plan, step 10 (review M8: rollback); STA-3273.
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { COMPOSE_DEPLOY } from "#core/constants/compose-deploy.constant";
import { RunwayUnresolvedError } from "#core/errors/runway-unresolved.error";
import { composeMembersOf } from "#core/functions/compose-members-of.function";
import { formatComposeImages } from "#node/functions/format-compose-images.function";
import type { ComposeContext } from "#node/types/compose-context.type";

/** One line of `deploys.jsonl`: when, which images, which Postgres image. */
type DeployRecord = {
  readonly at?: unknown;
  readonly image?: unknown;
  readonly images?: unknown;
};

/**
 * The `--image` text of the recorded deploy `which` names.
 *
 * @param context - the Compose context (`readComposeContext`).
 * @param which - `previous`, or the `at` time of one record.
 * @throws RunwayUnresolvedError when no such record exists or it cannot run this app.
 * @example
 * composeRollbackImagesOf(context, "previous"); // "digest=sha256:aa…,example=sha256:bb…"
 */
export function composeRollbackImagesOf(
  context: Pick<ComposeContext, "deployDir" | "environment" | "facts">,
  which: string,
): string {
  const path = join(context.deployDir, COMPOSE_DEPLOY.deploysFile);
  const records = existsSync(path)
    ? readFileSync(path, "utf8")
        .split("\n")
        .filter((line) => line.trim() !== "")
        .map((line) => JSON.parse(line) as DeployRecord)
    : [];
  const record =
    which === "previous" ? records.at(-2) : records.findLast((one) => one.at === which);
  if (record === undefined)
    throw new RunwayUnresolvedError(
      which === "previous"
        ? `${context.environment} has no earlier good up in ${COMPOSE_DEPLOY.deploysFile} to roll back to`
        : `no good up of ${context.environment} at ${which} in ${COMPOSE_DEPLOY.deploysFile}: give an \`at\` time it lists, or previous`,
    );
  const images = record.images;
  if (images !== null && typeof images === "object" && Object.keys(images).length > 0) {
    const members = images as Record<string, string>;
    return formatComposeImages({ image: Object.values(members)[0] ?? "", members });
  }
  if (typeof record.image !== "string" || record.image === "")
    throw new RunwayUnresolvedError(`the record at ${String(record.at)} names no image`);
  if (composeMembersOf(context.facts).length > 1)
    throw new RunwayUnresolvedError(
      `the record at ${String(record.at)} names one image, from before each member's image was recorded, and one image cannot run this app's several members: roll back to a later record, or give --image <member>=<image>,…`,
    );
  return record.image;
}
