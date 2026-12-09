/**
 * Stackra file contract:
 * Purpose: `cloudflareResourceEnvOf(root, environment)`, the deploy job variables an applied `runway resources` run
 *          recorded for `environment` (a bucket variable with its name, a KV variable with its namespace id), read from
 *          `<root>/.stackra/runway/cloudflare-resources.<env>.json`. `stackra runway up` (G7) merges them under the
 *          job's own environment before the Workers deploy, which reads each id by the variable its settings name.
 * Boundary: reads one file; answers `{}` when there is none. A file in another format version, or not JSON, is refused
 *           naming the file, never its content. Names and ids only.
 * Runtime: node
 * Governing contract: ADR 0542 (decision 3); ADR 0173 (ids by variable name); STA-3856.
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { RunwayInvalidError } from "#core/errors/runway-invalid.error";
import { CLOUDFLARE_RESOURCES_FILE } from "#node/constants/cloudflare-resources-file.constant";

/** A deploy job variable name. */
const VARIABLE = /^[A-Z][A-Z0-9_]*$/;

/**
 * The recorded variables of `environment`, or `{}`.
 *
 * @throws RunwayInvalidError when the file is not a record this version wrote.
 * @example
 * const env = { ...cloudflareResourceEnvOf(root, "staging"), ...process.env }; // the job's own value wins
 */
export function cloudflareResourceEnvOf(
  root: string,
  environment: string,
): Readonly<Record<string, string>> {
  const path = join(
    root,
    CLOUDFLARE_RESOURCES_FILE.folder,
    CLOUDFLARE_RESOURCES_FILE.name(environment),
  );
  if (!existsSync(path)) return {};
  let parsed: unknown;
  try {
    parsed = JSON.parse(readFileSync(path, "utf8")) as unknown;
  } catch {
    parsed = undefined;
  }
  const record = parsed as { version?: unknown; variables?: unknown } | undefined;
  const variables = record?.variables;
  if (
    record?.version !== CLOUDFLARE_RESOURCES_FILE.version ||
    typeof variables !== "object" ||
    variables === null ||
    Array.isArray(variables)
  )
    throw new RunwayInvalidError(path, [
      {
        path: "",
        message: `Expected a version ${CLOUDFLARE_RESOURCES_FILE.version} record written by runway resources apply; run it again`,
      },
    ]);
  return Object.fromEntries(
    Object.entries(variables as Record<string, unknown>).filter(
      (entry): entry is [string, string] => VARIABLE.test(entry[0]) && typeof entry[1] === "string",
    ),
  );
}
