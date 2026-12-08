/**
 * Stackra file contract:
 * Purpose: `cutoverChecklist({ oldHost, newHost, sources })`, the after-cutover checklist of a host or domain move
 *          (STA-3688), generated from what the repository declares (`CutoverSources`): every sign-in provider's
 *          callback, every OIDC redirect and post-logout URI on the old host, Sign in with Apple's return URL and every
 *          inbound webhook, each once with its old URL, its new URL and where to change it; then the fixed steps the
 *          Tanel launch learned (deploy the prep before the flip, create DNS early, list both host sets for Turnstile,
 *          the billing portal's return link, CSP errors in tabs left open).
 * Boundary: pure; URLs and names only. A redirect URI on another host is not this move's and is left out. A provider
 *           callback stays on the app's host, so a move that leaves it there needs no change: when `oldHost` and
 *           `newHost` are equal the function refuses, since there is no move to list. Hosts are bare names
 *           (`app.example.com`), every URL is https.
 * Runtime: isomorphic
 * Governing contract: STA-3688; ADR 0308 (rules 16 and 19); ADR 0206.
 */
import { CUTOVER_CONSOLES } from "#core/constants/cutover-consoles.constant";
import { RunwayUnresolvedError } from "#core/errors/runway-unresolved.error";
import type { CutoverChecklistItem } from "#core/types/cutover-checklist-item.type";
import type { CutoverSources } from "#core/types/cutover-sources.type";

/** A bare host name: lower-case labels joined by dots, no scheme, port or path. */
const HOST =
  /^(?=.{1,253}$)[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/;

/** Where a provider's URLs change; a provider not catalogued gets a line naming it. */
function consoleOf(provider: string): string {
  return (
    CUTOVER_CONSOLES[provider.toLowerCase()] ??
    `${provider}'s settings: the URL that points at the app's host`
  );
}

/** The https URL of `path` on `host`. */
const at = (host: string, path: string): string =>
  `https://${host}${path.startsWith("/") ? path : `/${path}`}`;

/** The URI with its host swapped, or `undefined` when it is not on `oldHost`. */
function moved(uri: string, oldHost: string, newHost: string): string | undefined {
  try {
    const url = new URL(uri);
    if (url.hostname !== oldHost) return undefined;
    url.hostname = newHost;
    return url.toString();
  } catch {
    return undefined;
  }
}

/**
 * The checklist of moving the app from `oldHost` to `newHost`.
 *
 * @throws RunwayUnresolvedError when a host is not a bare host name, or both are the same.
 * @example
 * cutoverChecklist({ oldHost: "app.old.example", newHost: "app.example.com", sources });
 * // [{ phase: "before", subject: "deploy the prep", … }, { phase: "change", subject: "google sign-in callback", … }, …]
 */
export function cutoverChecklist(input: {
  readonly oldHost: string;
  readonly newHost: string;
  readonly sources: CutoverSources;
}): CutoverChecklistItem[] {
  const { oldHost, newHost, sources } = input;
  for (const host of [oldHost, newHost])
    if (!HOST.test(host))
      throw new RunwayUnresolvedError(
        `${JSON.stringify(host)} is not a host name: pass the bare host, such as app.example.com`,
      );
  if (oldHost === newHost)
    throw new RunwayUnresolvedError(
      "the old and the new host are the same: there is no move to list",
    );
  const items: CutoverChecklistItem[] = [
    {
      phase: "before",
      subject: "deploy the prep",
      where: `deploy the change that serves ${newHost} (and redirects ${oldHost}) and confirm it is live BEFORE the flip; a prep that was never deployed leaves the flip nothing to land on`,
    },
    {
      phase: "before",
      subject: "create DNS early",
      where: `create the DNS records of ${newHost} well before the flip: resolvers cache "not found" for about 30 minutes, so a record made at flip time looks broken for that long`,
    },
    {
      phase: "before",
      subject: "Turnstile hostnames",
      where: `list both ${oldHost} and ${newHost} in the Turnstile widget's hostnames until the old host is retired`,
    },
  ];

  // The sign-in providers: each callback once, on the app's host.
  const seen = new Set<string>();
  const change = (item: Omit<CutoverChecklistItem, "phase">) => {
    const key = `${item.subject}|${item.oldUrl ?? ""}`;
    if (seen.has(key)) return;
    seen.add(key);
    items.push({ phase: "change", ...item });
  };
  for (const { provider, callbackPath } of sources.oauth)
    change({
      subject: `${provider} sign-in callback`,
      oldUrl: at(oldHost, callbackPath),
      newUrl: at(newHost, callbackPath),
      where: consoleOf(provider),
    });
  // Google checks the page's origin too, so the new host is added beside the redirect URI.
  if (sources.oauth.some(({ provider }) => provider.toLowerCase() === "google"))
    change({
      subject: "google JavaScript origin",
      oldUrl: `https://${oldHost}`,
      newUrl: `https://${newHost}`,
      where: consoleOf("google"),
    });
  for (const { app, kind, uri } of sources.redirectUris) {
    const next = moved(uri, oldHost, newHost);
    if (next !== undefined)
      change({
        subject: `${app} ${kind} URI`,
        oldUrl: uri,
        newUrl: next,
        where: consoleOf("zitadel"),
      });
  }
  if (sources.appleServiceId !== undefined)
    change({
      subject: `Sign in with Apple (${sources.appleServiceId}) domain and return URL`,
      oldUrl: `https://${oldHost}`,
      newUrl: `https://${newHost}`,
      where: consoleOf("apple"),
    });
  for (const { key, path } of sources.webhooks) {
    const provider = key.split(".").at(-1) ?? key;
    change({
      subject: `${key} webhook`,
      oldUrl: at(oldHost, path),
      newUrl: at(newHost, path),
      where: consoleOf(provider),
    });
  }

  if (sources.webhooks.some(({ key }) => key.split(".").at(-1) === "stripe"))
    items.push({
      phase: "after",
      subject: "billing portal return link",
      where: `the Stripe customer portal's default return link (Settings, Billing, Customer portal) points at ${newHost}`,
    });
  items.push(
    {
      phase: "after",
      subject: "sign in on the new host",
      where: `sign in through every provider on ${newHost}: "state_not_found" means a callback still points at ${oldHost}, whose redirect drops the state cookie`,
    },
    {
      phase: "after",
      subject: "tabs left open",
      where: `tabs opened on ${oldHost} before the move hit CSP connect-src errors; a reload on ${newHost} fixes them, tell support to expect it`,
    },
  );
  return items;
}
