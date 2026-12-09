/**
 * Stackra file contract:
 * Purpose: `readSiteOrigin`, the public origin of a docs member when its config sets no `url` (STA-3788): the
 *          production domain of the member's `runway.yaml` (`environments.production.domain`), as `https://<domain>`.
 *          The docs site's canonical links, share card URLs and sitemap are written on it.
 * Boundary: reads `<root>/runway.yaml` through `yaml`; writes nothing. A missing file, a file that does not parse, or
 *           no production domain answers `undefined` (the emitter then warns `docs_site_url_missing`); runway's own
 *           schema validates the file at deploy, so nothing is refused here.
 * Runtime: node
 * Governing contract: ADR 0296 (the member runway); ADR 0299 (decision 6: a member's public host); STA-3788.
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { parse } from "yaml";

/**
 * The member's production origin, or `undefined`.
 *
 * @param root - the member root.
 * @example
 * readSiteOrigin("/repo/apps/docs"); // "https://docs.stackra.figentra.com"
 */
export function readSiteOrigin(root: string): string | undefined {
  const path = join(root, "runway.yaml");
  if (!existsSync(path)) return undefined;
  let runway: unknown;
  try {
    runway = parse(readFileSync(path, "utf8"));
  } catch {
    return undefined;
  }
  const domain = (runway as { environments?: { production?: { domain?: unknown } } } | null)
    ?.environments?.production?.domain;
  if (typeof domain !== "string" || domain.trim() === "") return undefined;
  const host = domain
    .trim()
    .replace(/^https?:\/\//, "")
    .replace(/\/+$/, "");
  return `https://${host}`;
}
