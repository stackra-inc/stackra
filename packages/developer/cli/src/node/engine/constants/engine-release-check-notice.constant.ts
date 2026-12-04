/**
 * Stackra file contract:
 * Purpose: `ENGINE_RELEASE_CHECK_NOTICE`, the disclosure `stackra engine fetch` prints after a download and the
 *          README repeats: the engine asks its vendor about new releases while it runs and has no switch for that,
 *          and a "forced upgrade" answer makes it try the vendor's own installer, which never touches the copy
 *          Stackra delivered (amendment item A1: "the release check disclosed").
 * Boundary: data only; user-facing text, so it says "the engine", never the product's name.
 * Runtime: node
 * Governing contract: amendment 2026-12-04 loop 1, item A1 and step 8; questionnaire W (the engine's three ways of
 *                     calling home).
 */

/** Printed once per download, and in the README's engine section. */
export const ENGINE_RELEASE_CHECK_NOTICE = [
  "about the engine's network use:",
  "  - telemetry is off: Stackra sets the engine's documented switch on every run",
  "  - while it runs, the engine asks its vendor about new releases (about once an hour); it has no switch for this",
  "  - if that answer demands an upgrade, the engine may try its vendor's installer and stop; Stackra keeps running",
  "    only the pinned, verified copy in its cache, so run `stackra engine fetch` again and report the stop",
].join("\n");
