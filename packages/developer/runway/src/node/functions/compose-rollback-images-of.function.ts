/**
 * Stackra file contract:
 * Purpose: `composeRollbackImagesOf(context, which)`, what `up --rollback` runs (review M8; R4-H2, STA-3273): every
 *          member's image of one recorded good `up`, read from the environment's `deploys.jsonl`, so all members roll
 *          back together to that record and each keeps its own image (and so its hosted list and queue namespace).
 *          `which` is `previous` or the `at` time of one record, as `deploys.jsonl` prints it. `previous` steps back
 *          through the history (round 7): a rollback's own record names the record it rolled back to (`rollbackOf`),
 *          so the next `previous` goes to the deploy before that one, never back to the deploy just rolled away from.
 *          The answer is the `--image` text (`formatComposeImages`), so a rollback takes the same path as an image an
 *          operator gives (render pins it, the smoke boots each member's image, the plan refuses what it refuses for a
 *          given image), the record's own `at` (which `up` writes as `rollbackOf`), and a warning when the target's
 *          code is older than the schema the database is at: migrations only go forward (ADR 0159), so the older code
 *          runs on the newer tables, which is safe only when the newer migrations were expand-only.
 * Boundary: reads `deploys.jsonl` only. Throws `RunwayUnresolvedError` when there is no record to roll back to, when no
 *           record has that time, and when an app of several members meets a record written before the per-member
 *           images were recorded (it names one image, which can no longer run such an app). The schema a record holds is
 *           each database's applied version after that `up` (`schema`); a record without it gives no warning.
 * Runtime: node
 * Governing contract: the 2026-12-04 loop 1 plan, step 10 (review M8: rollback); ADR 0159 (forward-only migrations);
 *                     STA-3273.
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { COMPOSE_DEPLOY } from "#core/constants/compose-deploy.constant";
import { RunwayUnresolvedError } from "#core/errors/runway-unresolved.error";
import { composeMembersOf } from "#core/functions/compose-members-of.function";
import { formatComposeImages } from "#node/functions/format-compose-images.function";
import type { ComposeContext } from "#node/types/compose-context.type";

/** One line of `deploys.jsonl`: when, which images, which schema, and the record a rollback went back to. */
type DeployRecord = {
  readonly at?: unknown;
  readonly image?: unknown;
  readonly images?: unknown;
  readonly schema?: unknown;
  readonly rollbackOf?: unknown;
};

/** The applied version of each database a record holds, or an empty map. */
function schemaOf(record: DeployRecord | undefined): Record<string, number> {
  const schema = record?.schema;
  if (schema === null || typeof schema !== "object") return {};
  return Object.fromEntries(
    Object.entries(schema as Record<string, unknown>).filter(
      (entry): entry is [string, number] => typeof entry[1] === "number",
    ),
  );
}

/**
 * The record `previous` steps back to: the last good `up` before the one the environment now runs (a rollback's record
 * stands for the record it rolled back to), skipping every rollback record.
 */
function previousOf(records: readonly DeployRecord[]): DeployRecord | undefined {
  const last = records.at(-1);
  if (last === undefined) return undefined;
  const standsFor = typeof last.rollbackOf === "string" ? last.rollbackOf : last.at;
  const position = records.findLastIndex(
    (record) => record.at === standsFor && record.rollbackOf === undefined,
  );
  const before = position === -1 ? records.length - 1 : position;
  return records.slice(0, before).findLast((record) => record.rollbackOf === undefined);
}

/**
 * The `--image` text, the `at` and the schema warning of the recorded deploy `which` names.
 *
 * @param context - the Compose context (`readComposeContext`).
 * @param which - `previous`, or the `at` time of one record.
 * @throws RunwayUnresolvedError when no such record exists or it cannot run this app.
 * @example
 * composeRollbackImagesOf(context, "previous");
 * // { images: "digest=sha256:aa…,example=sha256:bb…", at: "2026-12-05T12:59:29.384Z" }
 */
export function composeRollbackImagesOf(
  context: Pick<ComposeContext, "deployDir" | "environment" | "facts">,
  which: string,
): { readonly images: string; readonly at: string; readonly warning?: string } {
  const path = join(context.deployDir, COMPOSE_DEPLOY.deploysFile);
  const records = existsSync(path)
    ? readFileSync(path, "utf8")
        .split("\n")
        .filter((line) => line.trim() !== "")
        .map((line) => JSON.parse(line) as DeployRecord)
    : [];
  const record =
    which === "previous" ? previousOf(records) : records.findLast((one) => one.at === which);
  if (record === undefined || typeof record.at !== "string")
    throw new RunwayUnresolvedError(
      which === "previous"
        ? `${context.environment} has no earlier good up in ${COMPOSE_DEPLOY.deploysFile} to roll back to`
        : `no good up of ${context.environment} at ${which} in ${COMPOSE_DEPLOY.deploysFile}: give an \`at\` time it lists, or previous`,
    );
  // The target's code was built for the schema its up left; the database is at the schema of the last up.
  const target = schemaOf(record);
  const now = schemaOf(records.at(-1));
  const behind = Object.entries(target)
    .filter(([database, version]) => (now[database] ?? version) > version)
    .map(([database, version]) => `${database} ${version} < ${now[database] ?? version}`);
  const warning =
    behind.length === 0
      ? undefined
      : `the code at ${record.at} is older than the database schema (${behind.join(", ")}): migrations only go forward, so it runs on the newer tables, which is safe only if the newer migrations were expand-only (ADR 0159)`;
  const at = record.at;
  const images = record.images;
  if (images !== null && typeof images === "object" && Object.keys(images).length > 0) {
    const members = images as Record<string, string>;
    const text = formatComposeImages({ image: Object.values(members)[0] ?? "", members });
    return { images: text, at, ...(warning === undefined ? {} : { warning }) };
  }
  if (typeof record.image !== "string" || record.image === "")
    throw new RunwayUnresolvedError(`the record at ${at} names no image`);
  if (composeMembersOf(context.facts).length > 1)
    throw new RunwayUnresolvedError(
      `the record at ${at} names one image, from before each member's image was recorded, and one image cannot run this app's several members: roll back to a later record, or give --image <member>=<image>,…`,
    );
  return { images: record.image, at, ...(warning === undefined ? {} : { warning }) };
}
