/**
 * Stackra file contract:
 * Purpose: `loadStartupRecord(page, surface, fetcher)`, the record the page boots with: the inline record (the edge,
 *          the dev server, a static page that holds it), else the static surface's `startup.json` beside the page,
 *          else a local record (no tenant, no bundles, the document's language) for the shell run alone. An HTML answer
 *          to `startup.json` is a host's single-page fallback (Vite's dev and preview servers, most static hosts), so
 *          it means "no static record", never a record to parse.
 * Boundary: reads the DOM and at most one same-folder file; a record that is present but malformed is refused, never
 *           replaced by the local one, so a broken deploy shows an error instead of an empty landing page.
 * Runtime: browser
 * Governing contract: ADR 0437 (decision 3); ADR 0436 (amendment of 2026-12-04, decision 4: `delivery: static`).
 */
import { checkStartupRecord } from "#src/boot/check-startup-record.function";
import { readStartupRecord } from "#src/boot/read-startup-record.function";
import { STARTUP_FILE } from "#src/constants/startup-file.constant";
import type { StartupRecord } from "#src/types/startup-record.type";

/**
 * The page's startup record.
 *
 * @param surface - this shell's surface, used for the local record.
 * @param fetcher - the browser's `fetch`.
 * @throws Error when a present record is malformed, or `startup.json` answers anything but JSON, the HTML page or 404.
 * @example
 * const record = await loadStartupRecord(document, "landing", fetch);
 */
export async function loadStartupRecord(
  page: Document,
  surface: string,
  fetcher: (url: string) => Promise<{
    readonly ok: boolean;
    readonly status: number;
    readonly headers: { readonly get: (name: string) => string | null };
    readonly json: () => Promise<unknown>;
  }>,
): Promise<StartupRecord> {
  const inline = readStartupRecord(page);
  if (inline !== undefined) return inline;
  const response = await fetcher(STARTUP_FILE);
  const type =
    (response.headers.get("content-type") ?? "").split(";")[0]?.trim().toLowerCase() ?? "";
  // The host's own page for an unknown path: there is no static record, so the shell runs alone.
  const fallback = response.ok && type === "text/html";
  if (response.ok && !fallback) {
    // `application/json` or any `+json` type; anything else would fail inside json() with no useful message.
    if (type !== "application/json" && !type.endsWith("+json"))
      throw new Error(`${STARTUP_FILE} answered ${type || "no content type"}, not JSON`);
    return checkStartupRecord(await response.json(), STARTUP_FILE);
  }
  // 404: no static record, so the shell runs alone. Anything else is a broken host, reported.
  if (!fallback && response.status !== 404)
    throw new Error(`${STARTUP_FILE} answered ${response.status}`);
  const locale = page.documentElement.lang || "en";
  return {
    product: "local",
    surface,
    locales: { default: locale, enabled: [locale] },
    bundles: [],
  };
}
