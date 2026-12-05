/**
 * Stackra file contract:
 * Purpose: `genCatalogue`, the component catalogue shipped inside @stackra/ui (STA-3297), so an agent reads it offline
 *          from `node_modules`: `index.json` (one row per component: name, title, description, category, platforms,
 *          parts, keywords and the import line per platform) and `components/<slug>.json` (the row plus related
 *          components, tokens, guidance, HeroUI links and the full API per platform: every prop with its type,
 *          default, required flag, description, the HeroUI prop it replaces and any deprecation).
 * Boundary: pure over the registry, the generated API docs and the English showcase catalogue; gen.ts writes what it
 *           returns under `packages/design-system/ui/assets/data/catalogue` (or `--check`s it). English only: titles
 *           and descriptions come from `showcase::`, the API from the props files. A module kit's entries are left out
 *           (each kit ships its own).
 * Runtime: node
 * Governing contract: STA-3297 ask 1; ADR 0521 decision 11 (the docs over the developer MCP); ADR 0234 (assets/data).
 */
import { componentKeys } from "../src/registry/component-keys.function.ts";
import { docKeys } from "../src/registry/doc-keys.function.ts";
import { importLine } from "../src/registry/import-line.function.ts";
import { lookupMessage } from "../src/registry/lookup-message.function.ts";
import type { ApiDoc } from "../src/types/api-doc.type.ts";
import type { ComponentEntry } from "../src/types/component-entry.type.ts";
import { stableJson } from "./stable-json.function.ts";

/** The package the catalogue describes and ships in. */
const UI = "@stackra/ui";

/** What the index says about itself, for an agent that opens it cold. */
const ABOUT =
  "The component catalogue of @stackra/ui, generated from the showcase registry and the props files. " +
  "index.json lists every component; components/<slug>.json holds its parts, guidance and the API per platform " +
  "(props with type, default, required, description, the HeroUI prop each replaces, and deprecations). " +
  "Import from the line in `imports`; never from @heroui/react or heroui-native directly.";

/**
 * Builds the catalogue files.
 *
 * @param entries - the registry, in listing order.
 * @param docs - the generated API docs (`genApi(...).docs`).
 * @param en - the parsed English `showcase.json`.
 * @returns path (relative to the catalogue folder) -> file content.
 * @example
 * const files = genCatalogue(entries, api.docs, catalogue("en"));
 * files.get("index.json"); // the component list
 */
export function genCatalogue(
  entries: readonly ComponentEntry[],
  docs: readonly ApiDoc[],
  en: unknown,
): Map<string, string> {
  const files = new Map<string, string>();
  const rows: Record<string, unknown>[] = [];
  const text = (id: string): string | undefined => lookupMessage(en, id);
  for (const entry of entries) {
    if (entry.packageName !== UI) continue;
    const key = `${entry.tier}/${entry.slug}`;
    const keys = componentKeys(entry);
    const guidance = docKeys(entry).fields;
    // the registry's own synonyms, then the catalogue's words, without repeats
    const keywords = [
      ...new Set([
        ...entry.keywords,
        ...(text(keys.keywords) ?? "")
          .split(",")
          .map((word) => word.trim())
          .filter(Boolean),
      ]),
    ];
    const imports = Object.fromEntries(
      entry.platforms.map((platform) => [platform, importLine(entry, platform)]),
    );
    const row = {
      key,
      slug: entry.slug,
      name: entry.exportName,
      title: text(keys.title) ?? entry.exportName,
      description: text(keys.description) ?? "",
      category: entry.category,
      platforms: entry.platforms,
      ...(entry.status ? { status: entry.status } : {}),
      ...(entry.advanced ? { advanced: true } : {}),
      parts: entry.parts,
      keywords,
      imports,
      file: `components/${entry.slug}.json`,
    };
    rows.push(row);
    // the API per platform, without the generator's bookkeeping hash
    const api = Object.fromEntries(
      docs
        .filter((doc) => doc.key === key)
        .map((doc) => [
          doc.platform,
          { ...doc, generatedFrom: { propsFiles: doc.generatedFrom.propsFiles } },
        ]),
    );
    const heroui = Object.fromEntries(
      Object.entries(entry.hero).flatMap(([platform, link]) =>
        link?.docsUrl ? [[platform, link.docsUrl]] : [],
      ),
    );
    // the parts each platform really has (review M5), from the generated API; `parts` stays the registry's list
    const platformParts = Object.fromEntries(
      Object.entries(api).map(([platform, doc]) => [platform, doc.parts.map((part) => part.name)]),
    );
    const record = {
      ...row,
      platformParts,
      related: entry.related,
      tokens: entry.tokens,
      guidance: {
        what: text(guidance.what) ?? "",
        when: text(guidance.when) ?? "",
        rtl: text(guidance.rtl) ?? "",
      },
      ...(Object.keys(heroui).length > 0 ? { heroui } : {}),
      api,
    };
    // compact: the copy ships in every install of @stackra/ui, so no indentation (review L8)
    files.set(row.file, stableJson(record, 0));
  }
  files.set(
    "index.json",
    stableJson({ about: ABOUT, package: UI, count: rows.length, components: rows }, 0),
  );
  return files;
}
