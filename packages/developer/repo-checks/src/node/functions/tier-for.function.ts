/**
 * Stackra file contract:
 * Purpose: `tierFor(dir)`, the one turbo tier tag a member's directory implies; null for the repository root. A
 *          deployed platform integration of a product (`packages/integrations/<platform>`, Shopify or WordPress) is an
 *          app by the tier test, kept under `packages/` by the owner's exception of 2026-11-30 (STA-2936).
 * Boundary: pure.
 * Runtime: node
 * Governing contract: ADR 0003 (tiers); ADR 0284 (a Worker reuses the app tier); STA-2936 (deployed integrations);
 *                     ADR 0441 amendment of 2026-12-04 (a shell line under templates/ is an app).
 */

/**
 * The tier tag of the member at `dir`: `tier:app`, `tier:config`, `tier:lib`, `tier:service`, `unknown`, or null for
 * the repository root.
 *
 * @param dir - repository-relative, forward slashes; "" for the root.
 * @example
 * tierFor("workers/edge"); // "tier:app"
 * tierFor("packages/integrations/shopify"); // "tier:app"
 * tierFor("templates/console"); // "tier:app"
 */
export function tierFor(dir: string): string | null {
  if (dir === "") return null;
  if (dir.startsWith("apps/")) return "tier:app";
  // ADR 0284: a Cloudflare Worker member is deployed like an app and reuses its tier.
  if (dir.startsWith("workers/")) return "tier:app";
  if (dir.startsWith("packages/tooling/")) return "tier:config";
  // STA-2936: a deployed integration is an app, grouped under packages/integrations by the owner's exception.
  if (/^packages\/integrations\/[^/]+$/.test(dir)) return "tier:app";
  if (dir.startsWith("packages/")) return "tier:lib";
  // ADR 0441 (amended 2026-12-04): a shell line under templates/<name> is built and served like an app.
  if (/^templates\/[^/]+$/.test(dir)) return "tier:app";
  if (dir.startsWith("services/")) return "tier:service";
  return "unknown";
}
