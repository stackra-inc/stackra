/**
 * Stackra file contract:
 * Purpose: `readUiComponent(dir, row, options)`, one component's record of the shipped @stackra/ui catalogue
 *          (`components/<slug>.json`) for `ui_describe` (STA-3297): narrowed to a platform, to parts and to a section
 *          on request, written as compact JSON, and capped (review M7): over `UI_DESCRIBE_LIMIT` characters the API
 *          becomes an outline of part and prop names with a note on how to narrow the request.
 * Boundary: reads one JSON file inside the catalogue folder; the file must be a regular file (no symbolic link) whose
 *           real path stays inside the folder's real path (review L1).
 * Runtime: node
 * Governing contract: STA-3297 (ask 4); ADR 0521 decision 11.
 */
import { lstatSync, readFileSync, realpathSync } from "node:fs";
import { resolve, sep } from "node:path";

import { UI_DESCRIBE_LIMIT } from "#node/constants/ui-describe-limit.constant";
import type { UiCatalogueRow } from "#core/types/ui-catalogue-row.type";
import type { UiDescribeOptions } from "#node/types/ui-describe-options.type";

/** One part of a platform's API, as far as this reader looks at it. */
type Part = { readonly name: string; readonly props?: readonly { readonly name: string }[] };

/**
 * The record of `row`, narrowed and capped, as compact JSON text.
 *
 * @param dir - the catalogue folder.
 * @param row - the component's index row.
 * @param options - a platform, part names and a section to keep.
 * @returns the JSON text, never longer than about `UI_DESCRIBE_LIMIT` characters.
 * @throws Error when the row's file is a symbolic link or would leave the catalogue folder.
 */
export function readUiComponent(
  dir: string,
  row: UiCatalogueRow,
  options: UiDescribeOptions = {},
): string {
  const file = resolve(dir, row.file);
  const stats = lstatSync(file);
  if (stats.isSymbolicLink() || !stats.isFile())
    throw new Error(`${row.file} is not a catalogue file`);
  if (!realpathSync(file).startsWith(realpathSync(dir) + sep))
    throw new Error(`${row.file} is outside the catalogue`);
  const record = JSON.parse(readFileSync(file, "utf8")) as Record<string, unknown>;
  const allApi = (record["api"] ?? {}) as Record<string, { parts?: readonly Part[] }>;
  const platforms = options.platform ? [options.platform] : Object.keys(allApi);
  const wanted = options.parts?.map((part) => part.toLowerCase());
  const api = Object.fromEntries(
    platforms.flatMap((platform) => {
      const doc = allApi[platform];
      if (!doc) return [];
      const parts = wanted
        ? (doc.parts ?? []).filter((part) => wanted.includes(part.name.toLowerCase()))
        : doc.parts;
      return [[platform, { ...doc, parts }]];
    }),
  );
  const guidance = record["guidance"];
  const summary = Object.fromEntries(
    Object.entries(record).filter(([name]) => name !== "api" && name !== "guidance"),
  );
  const body =
    options.section === "summary"
      ? summary
      : options.section === "guidance"
        ? { ...summary, guidance }
        : options.section === "api"
          ? { key: record["key"], name: record["name"], imports: record["imports"], api }
          : { ...summary, guidance, api };
  const text = JSON.stringify(body);
  if (text.length <= UI_DESCRIBE_LIMIT) return text;
  // too long for one tool result: keep every part and prop name, drop the per-prop detail, and say how to narrow
  const outline = Object.fromEntries(
    Object.entries(api).map(([platform, doc]) => [
      platform,
      (doc.parts ?? []).map((part) => ({
        name: part.name,
        props: (part.props ?? []).map((prop) => prop.name),
      })),
    ]),
  );
  const note =
    `Truncated: the full record is ${text.length} characters (limit ${UI_DESCRIBE_LIMIT}). ` +
    'Ask again with `platform`, `parts` (such as ["Sidebar.Menu"]) or `section` for the full prop rows.';
  const short = JSON.stringify({ ...summary, guidance, outline, note });
  return short.length <= UI_DESCRIBE_LIMIT
    ? short
    : `${short.slice(0, UI_DESCRIBE_LIMIT)}… (${note})`;
}
