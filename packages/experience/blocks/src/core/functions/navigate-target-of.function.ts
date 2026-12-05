/**
 * Stackra file contract:
 * Purpose: `navigateTargetOf(target, allowedOrigins)`, what a model-chosen `navigate` target may open: a path on the
 *          app's own origin, or an `https:` URL whose origin the host allows, with that origin's host name to show
 *          beside the button; anything else (`javascript:`, `data:`, `//host`, `/\host`, a route key, an `https:` URL
 *          off the list) opens nothing.
 * Boundary: pure. The target comes from a model and may be injected through a tool result, so the widget checks it
 *           again before the host sees it (the catalogue schema already refuses unsafe targets on the server). An
 *           external link always names its destination, so a label cannot hide where it leads.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 21 and 22, amendment of 2026-12-05: `data:` and `javascript:` links stay
 *                     refused).
 */
import { isAppPath, isHttpsLink } from "@stackra/ai/contracts";

/**
 * The target to open and, for an external one, the host name to show; `undefined` when it must not open.
 *
 * @param target - the `answer.actions` item's target.
 * @param allowedOrigins - the host's `https:` origins (`https://help.example.com`); none allows no external link.
 * @example
 * navigateTargetOf("/orders/1042", []); // { href: "/orders/1042" }
 * navigateTargetOf("https://help.example.com/a", ["https://help.example.com"]); // { href, external: "help.example.com" }
 */
export function navigateTargetOf(
  target: string,
  allowedOrigins: readonly string[] = [],
): { readonly href: string; readonly external?: string } | undefined {
  if (isAppPath(target)) return { href: target };
  if (!isHttpsLink(target)) return undefined;
  const url = new URL(target);
  return allowedOrigins.includes(url.origin)
    ? { href: url.href, external: url.hostname }
    : undefined;
}
