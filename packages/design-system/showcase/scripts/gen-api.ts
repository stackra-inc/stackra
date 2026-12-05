/**
 * Stackra file contract:
 * Purpose: `genApi`: one `ApiDoc` per component folder and platform of @stackra/ui (parts from the
 *          sibling `*.props.ts` files in registry order, props, events, render props, animation tables, hooks and
 *          slots, HeroUI's own text filled in from `vendor/heroui*`), plus `api/index.json` and the English `api::`
 *          catalogue seed (`assets/lang/en/api.json`). An entry reads its `folders` (default `[slug]`), so one doc
 *          can gather several folders and a folder can feed several entries (STA-3297).
 * Boundary: pure over the files it reads; gen.ts writes (or `--check`s) what it returns. No new dependency.
 * Runtime: node
 * Governing contract: showcase redesign spec (2026-10-27) sections 7.1 and 7.2; STA-3297 (entries read by folder).
 */
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";

import { importLine } from "../src/registry/import-line.function.ts";
import { langSegment } from "../src/registry/lang-segment.function.ts";
import type { ApiDoc } from "../src/types/api-doc.type.ts";
import type { ApiHook } from "../src/types/api-hook.type.ts";
import type { ApiPart } from "../src/types/api-part.type.ts";
import type { ApiProp } from "../src/types/api-prop.type.ts";
import type { ComponentEntry } from "../src/types/component-entry.type.ts";
import type { ApiOutput } from "./api-output.type.ts";
import { applyReplaces } from "./apply-replaces.function.ts";
import { compoundMembersOf } from "./compound-members.function.ts";
import type { HeroDoc } from "./hero-doc.type.ts";
import type { HeroPart } from "./hero-part.type.ts";
import type { HeroRow } from "./hero-row.type.ts";
import { listPropsFiles } from "./list-props-files.function.ts";
import { partName } from "./part-name.function.ts";
import type { PropsFile } from "./props-file.type.ts";
import { PropsReader } from "./props.reader.ts";
import { sortProps } from "./sort-props.function.ts";
import { stableJson } from "./stable-json.function.ts";

type Platform = "react" | "native";

const PACKAGES = { ui: ["free", "@stackra/ui"] } as const;

/** HeroUI table rows as ApiProp rows. */
function heroRows(rows: readonly HeroRow[] | undefined): ApiProp[] {
  return (rows ?? []).map((row) => ({
    name: row.name,
    type: row.type,
    ...(row.default ? { default: row.default } : {}),
    required: false,
    description: row.description,
    source: "heroui" as const,
  }));
}

/** Reads `vendor/<dir>/<platform>/<slug>.json`, or undefined. */
function readHero(
  vendor: string,
  dir: string,
  platform: Platform,
  slug: string,
): { doc: HeroDoc; path: string } | undefined {
  const path = join(vendor, dir, platform, `${slug}.json`);
  return existsSync(path)
    ? { doc: JSON.parse(readFileSync(path, "utf8")) as HeroDoc, path }
    : undefined;
}

/** One part: HeroUI-documented members take HeroUI's text and credit; `on*` members become events. */
function buildPart(
  name: string,
  props: readonly ApiProp[],
  omitted: readonly string[],
  hero?: HeroPart,
): ApiPart {
  const rows = applyReplaces(
    props.map((prop) => {
      const row =
        prop.source === "stackra"
          ? undefined
          : hero?.props.find((candidate) => candidate.name === prop.name);
      if (!row) return prop;
      const fallback = prop.default ?? row.default;
      return {
        ...prop,
        source: "heroui" as const,
        description: row.description || prop.description,
        ...(fallback ? { default: fallback } : {}),
      };
    }),
    omitted,
  );
  const passesThrough = rows.some((prop) => prop.source !== "stackra");
  const events = rows.filter((prop) => /^on[A-Z]/.test(prop.name));
  const renderProps = passesThrough ? heroRows(hero?.renderProps) : [];
  const animation = rows.some((prop) => prop.name === "animation") ? heroRows(hero?.animation) : [];
  return {
    name,
    ...(passesThrough && hero ? { extends: hero.name } : {}),
    props: sortProps(rows.filter((prop) => !events.includes(prop))),
    ...(renderProps.length > 0 ? { renderProps } : {}),
    ...(events.length > 0 ? { events: sortProps(events) } : {}),
    ...(animation.length > 0 ? { animation } : {}),
  };
}

/** Writes each described prop of `doc` into the nested `api::` catalogue `lang` (first description wins). */
function seedLang(
  lang: Record<string, unknown>,
  tier: string,
  slug: string,
  parts: readonly ApiPart[],
): void {
  for (const part of parts) {
    for (const prop of [...part.props, ...(part.events ?? [])]) {
      if (!prop.description || prop.name.startsWith("...")) continue;
      let node = lang;
      for (const segment of [tier, langSegment(slug), ...part.name.split(".")]) {
        const next = node[segment];
        node = (next && typeof next === "object" ? next : (node[segment] = {})) as Record<
          string,
          unknown
        >;
      }
      node[prop.name] ??= prop.description;
    }
  }
}

/** One folder's props files read for one platform, before they are named as parts. */
interface FolderRead {
  /** The folder, `src/<platform>/<folder>/`. */
  readonly folder: string;
  /** The folder's main file: `<folder>.props.ts`, else its first file. */
  readonly mainFile: string;
  /** True when the folder has a `<folder>.props.ts`; without one no file is the main part. */
  readonly hasMainFile: boolean;
  /** Every props or returns file of the folder that holds an exported `*Props`/`*Returns` type. */
  readonly read: readonly ({ readonly file: string } & NonNullable<
    ReturnType<PropsReader["read"]>
  >)[];
  /** Every file of the folder, for `generatedFrom`. */
  readonly files: readonly PropsFile[];
}

/**
 * The folders an entry's API is read from: its `folders`, or its slug. The first is the main one (STA-3297).
 *
 * @param entry - the registry entry.
 * @returns the folder names, main first.
 */
function foldersOf(entry: ComponentEntry): readonly string[] {
  return entry.folders ?? [entry.slug];
}

/**
 * Builds every ApiDoc. `showcase` is the package root (its parent holds ui), `entries` the registry.
 *
 * An entry's doc is read from its folders (`foldersOf`), so one entry can gather several folders (the keyboard
 * shortcuts) and a folder can feed several entries (SavedViews). A folder no entry reads still gets a doc of its own,
 * keyed by the folder, as before; the catalogue check decides whether that is allowed (an exported folder must feed an
 * entry, STA-3297).
 */
export function genApi(showcase: string, entries: readonly ComponentEntry[]): ApiOutput {
  const ds = join(showcase, "..");
  const vendor = join(showcase, "vendor");
  const files = new Map<string, string>();
  const docs: ApiDoc[] = [];
  const warnings: string[] = [];
  const index: Record<
    string,
    { react?: true; native?: true; partsCount: number; propsCount: number }
  > = {};
  const lang: Record<string, unknown> = {};
  const all = listPropsFiles(ds);
  const readers = {
    ui: new PropsReader(
      join(ds, "ui", "src"),
      all.filter((f) => f.pkg === "ui").map((f) => f.file),
    ),
  };
  // `<pkg>/<platform>/<folder>` -> its files, in listing order
  const groups = new Map<string, PropsFile[]>();
  for (const file of all) {
    const id = `${file.pkg}/${file.platform}/${file.slug}`;
    groups.set(id, [...(groups.get(id) ?? []), file]);
  }

  /** Reads one folder group once; the same folder may feed several entries. */
  const cache = new Map<string, FolderRead>();
  const readFolder = (id: string): FolderRead | undefined => {
    const group = groups.get(id);
    const [first] = group ?? [];
    if (!group || !first) return undefined;
    const cached = cache.get(id);
    if (cached) return cached;
    const reader = readers[first.pkg];
    const own = group.find((f) => f.file.endsWith(`/${first.slug}.props.ts`));
    const mainFile = (own ?? first).file;
    const read = group.flatMap((f) => {
      const result = reader.read(f.file, first.platform);
      return result ? [{ file: f.file, ...result }] : [];
    });
    const folder: FolderRead = {
      folder: first.slug,
      mainFile,
      hasMainFile: own !== undefined,
      read,
      files: group,
    };
    cache.set(id, folder);
    return folder;
  };

  // The docs to build: one per entry and platform that has a folder there, then one per folder no entry reads.
  const owned = new Set<string>();
  const jobs: {
    key: string;
    slug: string;
    tier: string;
    packageName: string;
    platform: Platform;
    entry?: ComponentEntry;
    folders: FolderRead[];
  }[] = [];
  for (const entry of entries) {
    if (entry.packageName !== PACKAGES.ui[1]) continue;
    for (const platform of ["react", "native"] as const) {
      const folders = foldersOf(entry).flatMap((folder) => {
        const id = `ui/${platform}/${folder}`;
        const read = readFolder(id);
        if (read) owned.add(id);
        return read ? [read] : [];
      });
      if (folders.length > 0)
        jobs.push({
          key: `${entry.tier}/${entry.slug}`,
          slug: entry.slug,
          tier: entry.tier,
          packageName: entry.packageName,
          platform,
          entry,
          folders,
        });
    }
  }
  for (const [id, group] of groups) {
    const [first] = group;
    if (!first || owned.has(id)) continue;
    const folder = readFolder(id);
    if (!folder) continue;
    const [tier, packageName] = PACKAGES[first.pkg];
    warnings.push(`${tier}/${first.slug}: props folder without a registry entry`);
    jobs.push({
      key: `${tier}/${first.slug}`,
      slug: first.slug,
      tier,
      packageName,
      platform: first.platform,
      folders: [folder],
    });
  }

  for (const { key, slug, tier, packageName, platform, entry, folders } of jobs) {
    const reader = readers.ui;
    // Naming (STA-3297): a folder's main file is `<folder>.props.ts`. In the entry's main folder it is the export
    // (`Button`); in a further folder it is named after its own type (`ShortcutHintProps` -> `ShortcutHint`). Every
    // other file is a part of that name (`Dropdown.Item`). A folder with no main file has no main part: its files are
    // named from the entry's export alone, so `field-select.props.ts` is `Field.Select`, not `Field`.
    // a folder no entry reads is named after its main type (`StateLayoutProps` -> `StateLayout`), as before
    const [primary] = folders;
    const exportName =
      entry?.exportName ??
      primary?.read.find((r) => r.file === primary.mainFile)?.typeName.replace(/Props$/, "") ??
      slug;
    const mainOf = (folder: FolderRead, isPrimary: boolean): string | undefined => {
      if (!folder.hasMainFile) return undefined;
      if (isPrimary) return exportName;
      return folder.read.find((r) => r.file === folder.mainFile)?.typeName.replace(/Props$/, "");
    };
    const main = exportName;
    const link = entry?.hero[platform];
    const hero = link ? readHero(vendor, "heroui", platform, link.slug) : undefined;

    const built = new Map<string, ApiPart>();
    const ownHooks: ApiHook[] = [];
    for (const [position, folder] of folders.entries()) {
      const folderMain = mainOf(folder, position === 0);
      // the base other parts are named from: the folder's main part, else the entry's export
      const base = folderMain ?? exportName;
      // a `*.returns.ts` types a hook's return value: the hook is listed under Hooks, not as a part
      for (const { file, target, props } of folder.read) {
        if (file.endsWith(".returns.ts"))
          ownHooks.push({ name: base, signature: `${base}(): ${target}`, returns: props });
      }
      for (const { file, typeName, props, omitted } of folder.read) {
        if (file.endsWith(".returns.ts")) continue;
        const isMain = folderMain !== undefined && file === folder.mainFile;
        const name = isMain ? folderMain : partName(typeName, base);
        const heroPart =
          hero?.doc.parts.find((part) => part.name === name) ??
          (isMain && position === 0 ? hero?.doc.parts[0] : undefined);
        built.set(name, buildPart(name, props, omitted, heroPart));
      }
    }
    // The parts this platform really has (review M5): a registry part `<Export>.<X>` the platform's compound lacks is
    // left out, and a member the registry does not list (the native SidePanel.Title) is added.
    const members = compoundMembersOf(
      join(ds, "ui", "src", platform, primary?.folder ?? slug),
      exportName,
    );
    const isOnPlatform = (name: string): boolean =>
      built.has(name) ||
      members === undefined ||
      !name.startsWith(`${exportName}.`) ||
      members.has(name.slice(exportName.length + 1));
    const extra = [...(members ?? [])].map((member) => `${exportName}.${member}`);
    const parts: ApiPart[] = [];
    for (const name of new Set([
      ...(entry?.parts ?? []).filter(isOnPlatform),
      main,
      ...extra,
      ...[...built.keys()].toSorted(),
    ])) {
      const part = built.get(name);
      if (part) {
        parts.push(part);
      } else if (extra.includes(name)) {
        // a real member with no props file of its own (a HeroUI part passed through)
        parts.push({ name, props: [] });
      } else if (entry?.parts.includes(name) && !ownHooks.some((hook) => hook.name === name)) {
        warnings.push(`${key} (${platform}): registry part ${name} has no props file`);
        parts.push({ name, props: [] });
      }
    }
    const indexFile = join(ds, "ui", "src", platform, "index.ts");
    const entryIndex = existsSync(indexFile) ? readFileSync(indexFile, "utf8") : "";
    // a HeroUI hook is listed only when our entry re-exports it
    const hooks = [
      ...ownHooks,
      ...(platform === "native" ? (hero?.doc.hooks ?? []) : [])
        .filter((hook) => new RegExp(`\\b${hook.name}\\b`).test(entryIndex))
        .map((hook) => ({
          name: hook.name,
          signature: hook.signature,
          returns: heroRows(hook.returns),
        })),
    ];
    const isHeroRendered = parts[0]?.props.some((prop) => prop.source !== "stackra") ?? false;
    const slots =
      platform === "react"
        ? isHeroRendered
          ? (hero?.doc.slots ?? [])
          : []
        : folders.flatMap((folder) =>
            folder.read.flatMap(({ file }) => reader.classNameSlots(file)),
          );
    const body = {
      parts,
      ...(hooks.length > 0 ? { hooks } : {}),
      ...(slots.length > 0 ? { slots } : {}),
    };
    const doc: ApiDoc = {
      key,
      platform,
      importLine: importLine(
        {
          packageName,
          exportName: main,
          ...(entry?.entryPoints ? { entryPoints: entry.entryPoints } : {}),
        },
        platform,
      ),
      generatedFrom: {
        propsFiles: folders.flatMap((folder) => folder.files.map((f) => relative(ds, f.file))),
        ...(hero ? { heroDoc: relative(showcase, hero.path) } : {}),
        hash: createHash("sha256").update(JSON.stringify(body)).digest("hex").slice(0, 16),
      },
      ...body,
    };
    docs.push(doc);
    files.set(`api/${platform}/${key}.json`, stableJson(doc));
    const propsCount = parts.reduce(
      (sum, part) => sum + part.props.length + (part.events?.length ?? 0),
      0,
    );
    const row = index[key] ?? { partsCount: 0, propsCount: 0 };
    index[key] = {
      ...row,
      [platform]: true,
      partsCount: Math.max(row.partsCount, parts.length),
      propsCount: Math.max(row.propsCount, propsCount),
    };
    seedLang(lang, tier, slug, parts);
  }
  files.set("api/index.json", stableJson(index));
  files.set("assets/lang/en/api.json", stableJson(lang));
  return { files, docs, warnings };
}
