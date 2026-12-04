/**
 * Stackra file contract:
 * Purpose: `RUNTIME_BANNER`, a test fixture: the service runtime's start banner as its pinned version (1.58.10)
 *          prints it (the log lines that must pass untouched are `RUNTIME_LOGS`, beside it).
 *          The banner lines are the runtime's own format strings, read on 2026-12-04 from the mise-installed binary
 *          (`strings` of `aqua-encoredev-encore/1.58.10/bin/encore`): "  Encore development server running!",
 *          "  Your API is running at:     %s", "  Development Dashboard URL:  %s", "  MCP SSE URL:                %s",
 *          "  New Encore release available: %s (you have %s)" and "  Update with: encore version update". The
 *          addresses filled in and the blank lines between the blocks are assumed: no runtime was started to record
 *          them (house rule: no dev server on the Mac), so a live recording on the box should replace this text.
 * Boundary: test support only; never imported by package code. It names the runtime because the runtime's own
 *           output does; nothing here is printed by the CLI.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); plan item A48 (2026-12-04 amendment, step C: tests cover the filter
 *                     with recorded banner text as a fixture).
 */

/** The start banner, with the update notice the runtime prints when a newer release exists. */
export const RUNTIME_BANNER = [
  "",
  "  Encore development server running!",
  "",
  "  Your API is running at:     http://127.0.0.1:4000",
  "  Development Dashboard URL:  http://127.0.0.1:9400/acme-x2b4",
  "  MCP SSE URL:                http://127.0.0.1:9400/acme-x2b4/mcp/sse",
  "",
  "  New Encore release available: v1.59.0 (you have v1.58.10)",
  "  Update with: encore version update",
  "",
].join("\n");
