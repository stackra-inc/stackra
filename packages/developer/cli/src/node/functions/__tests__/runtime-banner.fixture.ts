/**
 * Stackra file contract:
 * Purpose: `RUNTIME_BANNER`, a test fixture: the start of a real `encore run` of the pinned service runtime (1.58.10),
 *          recorded on 2026-12-04 from a minimal generated-style app (one service, an empty app id) run as `stackra
 *          dev` runs it: `--browser=never --port=4987`, output piped (no terminal), so the runtime wrote it all to
 *          stderr. It holds the runtime's progress lines (which the filter rewrites under `stackra dev:`), then its banner:
 *          the "server running" line, the API, dashboard and MCP address lines (wrapped in terminal styling codes) and the
 *          blank lines around them, exactly as recorded. Replaced before committing: the runtime's random local app
 *          id (`<local-id>`). Nothing else machine-specific was in it (no user name, home path or secret).
 * Boundary: test support only; never imported by package code. It names the runtime because the runtime's own
 *           output does; nothing here is printed by the CLI.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); plan item A48 (2026-12-04 amendment, step C: tests cover the filter
 *                     with recorded banner text as a fixture); review L4.
 */

/** The recorded start of a dev run, one array element per line, ending with the banner's trailing blank line. */
export const RUNTIME_BANNER = [
  "encore: Building Encore application graph...",
  "encore: Analyzing service topology...",
  "encore: Building Encore application graph done (500ms)",
  "encore: Analyzing service topology done (300ms)",
  "encore: Fetching application secrets...",
  "encore: Fetching application secrets done (150ms)",
  "encore: Starting Encore application...",
  "encore: Starting Encore application done (50ms)",
  "",
  "  Encore development server running!",
  "",
  "  Your API is running at:     \u001b[36mhttp://127.0.0.1:4987\u001b[0m",
  "  Development Dashboard URL:  \u001b[36mhttp://127.0.0.1:9400/<local-id>\u001b[0m",
  "  MCP SSE URL:                \u001b[36mhttp://127.0.0.1:9900/sse?app=<local-id>\u001b[0m",
  "",
  "",
].join("\n");
