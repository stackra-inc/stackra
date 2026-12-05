/**
 * Stackra file contract:
 * Purpose: `checkCatalogue`, the catalogue check CI runs (STA-3297): every component folder @stackra/ui exports feeds
 *          a registry entry; every entry's platforms are exactly the entry barrels that export it, so an import line
 *          never names a subpath without the export (RichTextEditor is `./rich-text` on web); every folder an entry
 *          names exists; and no prop of ours states a default in prose without the structured `default` beside it.
 * Boundary: a pure function over what it is given; `readCatalogueInput` reads the files, `check-catalogue.ts` prints
 *           the report and sets the exit code.
 * Runtime: node
 * Governing contract: STA-3297 (close the catalogue's holes and check it in CI); ADR 0303 decision 5 (parity).
 */
import type { ApiProp } from "../src/types/api-prop.type.ts";
import type { CatalogueCheckInput } from "./catalogue-check-input.type.ts";
import type { CatalogueReport } from "./catalogue-report.type.ts";
import { statesDefault } from "./states-default.function.ts";

/** The package whose catalogue this checks; a module kit's entries name their own package and are skipped. */
const UI = "@stackra/ui";

/** The platforms, in report order. */
const PLATFORMS = ["react", "native"] as const;

/**
 * Runs the catalogue check.
 *
 * @param input - the registry, the folders and barrels of @stackra/ui, and the API docs it ships.
 * @returns the errors (any one fails the check) and the informational notes.
 * @example
 * const { errors } = checkCatalogue(readCatalogueInput(root));
 * if (errors.length > 0) process.exitCode = 1;
 */
export function checkCatalogue(input: CatalogueCheckInput): CatalogueReport {
  const errors: string[] = [];
  const notes: string[] = [];
  const entries = input.entries.filter((entry) => entry.packageName === UI);

  for (const platform of PLATFORMS) {
    const barrel = input.barrels[platform];
    const folders = new Set(input.folders[platform]);
    // the folders each entry reads on this platform, so an exported folder no entry reads is a hole
    const read = new Map<string, string[]>();
    for (const entry of entries) {
      for (const folder of entry.folders ?? [entry.slug]) {
        read.set(folder, [...(read.get(folder) ?? []), `${entry.tier}/${entry.slug}`]);
      }
    }
    for (const folder of [...folders].toSorted()) {
      if (read.has(folder)) continue;
      if (barrel?.folders.has(folder)) {
        errors.push(
          `ui/${platform}/${folder}: @stackra/ui/${platform} exports it, but no registry entry reads it ` +
            `(add src/registry/components/free/${folder}.ts, or name the folder in an entry's \`folders\`)`,
        );
      } else {
        notes.push(`ui/${platform}/${folder}: internal (not exported), so it needs no entry`);
      }
    }
  }

  // A folder named on purpose (`folders`) must hold a props file on some platform; the default `[slug]` need not
  // (a hook entry such as use-breakpoint, or a HeroUI re-export).
  const anyFolder = new Set([...input.folders.react, ...input.folders.native]);
  for (const entry of entries) {
    for (const folder of entry.folders ?? []) {
      if (!anyFolder.has(folder))
        errors.push(
          `${entry.tier}/${entry.slug}: folder ${folder} has no props file on any platform`,
        );
    }
  }

  for (const entry of entries) {
    if (entry.status === "planned") continue;
    const key = `${entry.tier}/${entry.slug}`;
    for (const platform of PLATFORMS) {
      const subpath = entry.entryPoints?.[platform] ?? platform;
      const isListed = entry.platforms.includes(platform);
      const isExported = input.barrels[subpath]?.names.has(entry.exportName) ?? false;
      if (isListed && !isExported) {
        errors.push(
          `${key}: listed on ${platform}, but ${UI}/${subpath} does not export ${entry.exportName} ` +
            "(fix the platforms, or name the subpath in `entryPoints`)",
        );
      }
      // the platform's own barrel exports it, yet the entry leaves the platform out
      if (!isListed && input.barrels[platform]?.names.has(entry.exportName)) {
        errors.push(
          `${key}: ${UI}/${platform} exports ${entry.exportName}, but the entry is not listed on ${platform}`,
        );
      }
    }
  }

  // Our own props (source "stackra"): a default stated in words must also be the structured `default`.
  for (const doc of input.docs) {
    for (const part of doc.parts) {
      const rows: readonly ApiProp[] = [...part.props, ...(part.events ?? [])];
      for (const prop of rows) {
        if (
          prop.source !== "stackra" ||
          prop.default !== undefined ||
          prop.defaultNote !== undefined
        )
          continue;
        if (statesDefault(prop.description)) {
          errors.push(
            `${doc.key} (${doc.platform}) ${part.name}.${prop.name}: the description states a default ` +
              "the catalogue cannot read; add an `@default` tag",
          );
        }
      }
    }
  }

  return { errors, notes };
}
