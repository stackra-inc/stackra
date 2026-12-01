/**
 * Stackra file contract:
 * Purpose: `encoreHostMembers(host)`, the Stackra service members inside an existing Encore app (the folder holding its
 *          `encore.app`), sorted by their path: each folder below the app with a package.json and a
 *          `stackra.config.ts` whose layout is a service, and no authored `src/main.ts` (a v2 service is no Encore
 *          service yet). The app's hand-written Encore services are not members and are left alone.
 * Boundary: reads only. The walk stops at the first package.json on each branch (members do not nest) and skips
 *           `node_modules`, dot folders, Encore's `encore.gen` and gen's `stackra-encore`.
 * Runtime: node
 * Governing contract: ADR 0091 (amendment of 2026-11-30: a member of an existing Encore app); STA-2932.
 */
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";

import { ENCORE_SERVICES_DIR } from "#core/constants/encore-services-dir.constant";
import { readMemberFacts } from "#node/functions/read-member-facts.function";

/** Folders the walk never enters. */
const SKIPPED = new Set(["node_modules", "encore.gen", ENCORE_SERVICES_DIR]);

/** Whether `folder` is a Stackra service member that gen turns into Encore services. */
function isEncoreMember(folder: string): boolean {
  if (!existsSync(join(folder, "stackra.config.ts"))) return false;
  if (existsSync(join(folder, "src", "main.ts"))) return false;
  try {
    return readMemberFacts(folder).layout === "service";
  } catch {
    // A package.json without a name is no member.
    return false;
  }
}

/**
 * The Stackra service members of the Encore app at `host`, absolute and sorted.
 *
 * @param host - the folder holding the app's `encore.app`.
 * @example
 * encoreHostMembers("/repo/services"); // ["/repo/services/sales", "/repo/services/stock"]
 */
export function encoreHostMembers(host: string): string[] {
  const found: string[] = [];
  const walk = (folder: string): void => {
    // oxlint-disable-next-line unicorn/no-array-sort -- sorts an array built here, which nothing else holds; toSorted is ES2023 and the base lib is ES2022
    for (const entry of readdirSync(folder, { withFileTypes: true }).sort((a, b) =>
      a.name < b.name ? -1 : a.name > b.name ? 1 : 0,
    )) {
      if (!entry.isDirectory() || entry.name.startsWith(".") || SKIPPED.has(entry.name)) continue;
      const path = join(folder, entry.name);
      if (existsSync(join(path, "package.json"))) {
        if (isEncoreMember(path)) found.push(path);
        continue;
      }
      walk(path);
    }
  };
  walk(host);
  return found;
}
