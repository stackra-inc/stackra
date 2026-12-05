/**
 * Stackra file contract:
 * Purpose: `assetReport(root, options?)`, the slot report of one repository: reads `assets/brand/brand.yaml`, resolves
 *          each source role to its file and its state (missing, a Stackra placeholder by `PLACEHOLDER_HASHES`, or the
 *          app's own), checks PNG sources against the largest slot they feed, and makes one `AssetSlotRow` per slot of
 *          the declared families (`all`: every family). A composed slot is a placeholder when any source it is made
 *          from is one; listed store art is missing until a file is in its committed folder, and screenshots (captured
 *          by Runway into git-ignored `.stackra/screenshots`) always read as not made, so the committed README block is
 *          the same on every machine. Sources are refused when they are symlinks or leave `assets/brand/`, when an
 *          SVG has live `<text>`, when a file is neither SVG nor PNG, and when a PNG is too small, too large or (for
 *          icons) not square.
 * Boundary: reads only. Without a declaration the report has a problem and no rows. Never throws for a bad file: every
 *           problem is a line in `problems`.
 * Runtime: node
 * Governing contract: ADR 0441 (as amended: the app asset kit, decisions D4, D6, D7, D8 and D12).
 */
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";

import { SlotMake } from "#contracts/enums/slot-make.enum";
import { SlotState } from "#contracts/enums/slot-state.enum";
import type { AssetReport } from "#contracts/types/asset-report.type";
import type { AssetSlot } from "#contracts/types/asset-slot.type";
import type { AssetSlotRow } from "#contracts/types/asset-slot-row.type";
import type { SourceRole } from "#contracts/types/source-role.type";
import type { SourceStatus } from "#contracts/types/source-status.type";
import { ASSET_DEFAULTS } from "#core/constants/asset-defaults.constant";
import { ASSET_SLOTS } from "#core/constants/asset-slots.constant";
import { SOURCE_ROLES } from "#core/constants/source-roles.constant";
import { declaredFile } from "#core/functions/declared-file.function";
import { isPlaceholder } from "#core/functions/is-placeholder.function";
import { parseBrandYaml } from "#core/functions/parse-brand-yaml.function";
import { pngSize } from "#core/functions/png-size.function";
import { readBrandSources } from "#core/functions/read-brand-sources.function";

/** The smallest PNG each role may be, as the largest slot it feeds asks (app icons 1024, the social card 1200 x 630). */
const MIN_PNG: Partial<Record<SourceRole, { readonly width: number; readonly height: number }>> = {
  mark: { width: 1024, height: 1024 },
  markMono: { width: 1024, height: 1024 },
  appIcon: { width: 1024, height: 1024 },
  splash: { width: 1024, height: 1024 },
  social: { width: 1200, height: 630 },
};

/** The largest PNG side a source may have: resvg decodes a PNG at full size, so a huge one would exhaust memory. */
const MAX_PNG_SIDE = 8192;

/** Source roles that must be square (every icon is cut from them). */
const SQUARE: ReadonlySet<SourceRole> = new Set(["mark", "markMono", "appIcon"]);

/** Live text: resvg renders without fonts, so a `<text>` element would vanish from every slot. */
const LIVE_TEXT = /<text[\s>]/;

/**
 * True when a listed slot's committed repository path has a file (`<app>` matches any app folder). A path under
 * `.stackra/` (git-ignored screenshot captures) is never read: the committed README block must read the same on every
 * machine and in CI, so such a slot is always reported as captured by Runway (`not_made`), never by local state.
 */
function present(root: string, path: string): boolean {
  if (!path.includes("<app>")) return existsSync(join(root, path));
  const [head = "", tail = ""] = path.split("<app>");
  const dir = join(root, head);
  if (!existsSync(dir)) return false;
  return readdirSync(dir, { withFileTypes: true }).some(
    (entry) => entry.isDirectory() && existsSync(join(dir, entry.name, tail)),
  );
}

/** The made file of a slot as the row shows it, repository-relative. */
function madeFile(slot: AssetSlot): string {
  if (slot.make === SlotMake.Listed) return slot.files.map((file) => file.path).join(", ");
  if (slot.files.length === 0) return "not made by Stackra";
  const [first] = slot.files;
  const more = slot.files.length > 1 ? ` (+${slot.files.length - 1})` : "";
  const committed = slot.committed === undefined ? "" : `; committed: ${slot.committed.join(", ")}`;
  return `${ASSET_DEFAULTS.outDir}/${first?.path ?? ""}${more}${committed}`;
}

/**
 * The slot report of the repository at `root`.
 *
 * @example
 * const report = await assetReport(".");
 * const left = report.rows.filter((row) => row.state === SlotState.Placeholder);
 */
export async function assetReport(
  root: string,
  options: { readonly all?: boolean } = {},
): Promise<AssetReport> {
  const file = ASSET_DEFAULTS.brandFile;
  const first = await readBrandSources(root);
  if (first.bytes === undefined)
    return { file, problems: [`${file}: not found`], sources: [], rows: [] };
  const read = parseBrandYaml(new TextDecoder().decode(first.bytes));
  if ("problems" in read)
    return {
      file,
      problems: read.problems.map((line) => `${file}: ${line}`),
      sources: [],
      rows: [],
    };
  const { declaration } = read;
  const { files, problems: unreadable = [] } = await readBrandSources(root, declaration);
  const problems: string[] = [...unreadable];
  // A file several roles read (the mark is also the app icon and the splash by default) is size-checked once.
  const sized = new Set<string>();

  const sources: SourceStatus[] = (Object.keys(SOURCE_ROLES) as SourceRole[]).map((role) => {
    if (role === "colors") return { role, file, state: SlotState.Replaced };
    const name = declaredFile(declaration, role);
    if (name === undefined) return { role, state: SlotState.Missing };
    const where = `${ASSET_DEFAULTS.brandDir}/${name}`;
    // A folder source (the Icon Composer file) counts by its files; any file is enough, and none is a placeholder.
    const inner = [...files.keys()].filter((path) => path.startsWith(`${name}/`));
    const bytes = files.get(name);
    if (bytes === undefined && inner.length === 0)
      return { role, file: where, state: SlotState.Missing };
    if (bytes !== undefined && !sized.has(name)) {
      sized.add(name);
      const svg = name.toLowerCase().endsWith(".svg");
      const size = pngSize(bytes);
      const min = MIN_PNG[role];
      if (!svg && size === undefined)
        problems.push(`${where}: use an SVG or a PNG (other formats, such as JPEG, are not read)`);
      if (svg && LIVE_TEXT.test(new TextDecoder().decode(bytes)))
        problems.push(
          `${where}: has live <text>, which renders without fonts and would vanish; convert the text to paths (outlines) in your design tool`,
        );
      if (
        size !== undefined &&
        min !== undefined &&
        (size.width < min.width || size.height < min.height)
      )
        problems.push(
          `${where}: ${size.width} x ${size.height} is smaller than the ${min.width} x ${min.height} its largest slot needs`,
        );
      if (size !== undefined && Math.max(size.width, size.height) > MAX_PNG_SIDE)
        problems.push(
          `${where}: ${size.width} x ${size.height} is over ${MAX_PNG_SIDE} px a side; scale it down`,
        );
      if (size !== undefined && SQUARE.has(role) && size.width !== size.height)
        problems.push(
          `${where}: ${size.width} x ${size.height} is not square; icons are cut from it`,
        );
    }
    const placeholder = bytes !== undefined && isPlaceholder(name, bytes);
    return { role, file: where, state: placeholder ? SlotState.Placeholder : SlotState.Replaced };
  });
  const status = new Map(sources.map((source) => [source.role, source]));
  for (const role of ["mark"] as const)
    if (status.get(role)?.state === SlotState.Missing)
      problems.push(
        `${status.get(role)?.file ?? file}: the mark is missing; every icon is made from it`,
      );

  const families = new Set(declaration.targets);
  const rows: AssetSlotRow[] = ASSET_SLOTS.filter(
    (slot) => options.all === true || families.has(slot.family),
  ).map((slot) => {
    const inputs = slot.inputs.map((role) => status.get(role));
    let state: SlotState;
    if (slot.make === SlotMake.System || slot.make === SlotMake.Later) state = SlotState.NotMade;
    else if (slot.make === SlotMake.Listed)
      state = slot.files.some((made) => made.path.startsWith(".stackra/"))
        ? SlotState.NotMade
        : slot.files.some((made) => present(root, made.path))
          ? SlotState.Replaced
          : SlotState.Missing;
    else if (inputs.some((input) => input?.state === SlotState.Missing)) state = SlotState.Missing;
    else if (inputs.some((input) => input?.state === SlotState.Placeholder))
      state = SlotState.Placeholder;
    else state = SlotState.Replaced;
    const named = [
      ...new Set(
        inputs
          .filter((input) => input !== undefined && input.role !== "colors")
          .map((input) => input?.file ?? `(${input?.role ?? ""} not declared)`),
      ),
    ];
    const source =
      slot.make === SlotMake.Listed
        ? "supplied by you (never generated)"
        : slot.inputs.length === 0
          ? "-"
          : [...named, ...(slot.inputs.includes("colors") ? ["colors"] : [])].join(" + ");
    return {
      slot: slot.id,
      label: slot.label,
      family: slot.family,
      platform: slot.platform,
      channel: slot.channel,
      need: slot.need,
      make: slot.make,
      size: slot.size,
      source,
      file: madeFile(slot),
      state,
      ifMissing: slot.ifMissing,
    };
  });
  return { file, declaration, problems, sources, rows };
}
