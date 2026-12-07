/**
 * Stackra file contract:
 * Purpose: `workerMemberKey(root, memberRoot)`, the key of the service at `memberRoot` under the root runway's
 *          `targets.cloudflare-workers.members`: the entry whose `path` is the service folder and that has a `service`
 *          block (a generated service, ADR 0542), the one `stackra runway workers:export --member` takes.
 * Boundary: reads the root runway.yaml only. Refuses with a `CliUsageError` naming the fix when there is no such entry,
 *           so a dev run never starts a Worker Runway cannot export.
 * Runtime: node
 * Governing contract: ADR 0542 (decisions 1 and 2); STA-3294 (Q10).
 */
import { existsSync, readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";

import { parse } from "yaml";

import { CliUsageError } from "#node/errors/cli-usage.error";

/** The mapping entries of `value`, or none. */
function entriesOf(value: unknown): [string, unknown][] {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? Object.entries(value as Record<string, unknown>)
    : [];
}

/** The field `key` of a mapping, or undefined. */
function fieldOf(value: unknown, key: string): unknown {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)[key]
    : undefined;
}

/**
 * The `targets.cloudflare-workers` member key of the service at `memberRoot`.
 *
 * @param root - the workspace root holding runway.yaml.
 * @param memberRoot - the service folder.
 * @throws CliUsageError when the root runway names no generated service member at that path.
 * @example
 * workerMemberKey("/work/acme", "/work/acme/services/example"); // "example"
 */
export function workerMemberKey(root: string, memberRoot: string): string {
  const folder = relative(root, memberRoot).split(sep).join("/");
  const file = join(root, "runway.yaml");
  let runway: unknown;
  try {
    runway = existsSync(file) ? (parse(readFileSync(file, "utf8")) as unknown) : undefined;
  } catch {
    runway = undefined;
  }
  const members = entriesOf(
    fieldOf(fieldOf(fieldOf(runway, "targets"), "cloudflare-workers"), "members"),
  );
  const found = members.find(
    ([, member]) => fieldOf(member, "path") === folder && fieldOf(member, "service") !== undefined,
  );
  if (found === undefined)
    throw new CliUsageError(
      `the dev environment runs services on Workers, but runway.yaml has no targets.cloudflare-workers member for ${folder}: add one with path: ${folder} and a service block (stackra create --target workers writes it)`,
    );
  return found[0];
}
