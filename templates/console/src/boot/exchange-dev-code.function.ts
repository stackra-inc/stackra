/**
 * Stackra file contract:
 * Purpose: `exchangeDevCode(page, fetcher, storage)`, the development sign-in: when `stackra dev` opened the console
 *          with a one-time code in the URL fragment (`#stackra-dev-code=<code>`), the shell posts the code to the dev
 *          server, keeps the session token it answers for this tab, and removes the code from the address bar. It
 *          answers the session: the new token, the tab's earlier one, or none.
 * Boundary: runs only on a loopback host (`LOOPBACK_HOSTS`); on any other host the code is dropped unused, so a tunnel
 *           or LAN address never signs anyone in. A refused or failed exchange leaves no session and no code behind.
 *           Writes only the tab's session storage and the page's history entry.
 * Runtime: browser
 * Governing contract: ADR 0436 (amendment of 2026-12-04, decision 7); ADR 0515 (decision 5).
 */
import { DEV_SIGN_IN } from "#src/constants/dev-sign-in.constant";
import { LOOPBACK_HOSTS } from "#src/constants/loopback-hosts.constant";

/** What the exchange needs of the page: its address and history. */
type Page = {
  readonly location: {
    readonly hostname: string;
    readonly hash: string;
    readonly pathname: string;
    readonly search: string;
  };
  readonly history: {
    readonly replaceState: (data: unknown, unused: string, url: string) => void;
  };
};

/**
 * Trades a development one-time code for the tab's session.
 *
 * @param fetcher - the browser's `fetch`.
 * @param storage - the tab's `sessionStorage`.
 * @example
 * const session = await exchangeDevCode(window, fetch, sessionStorage);
 */
export async function exchangeDevCode(
  page: Page,
  fetcher: (
    url: string,
    init: {
      readonly method: "POST";
      readonly headers: Record<string, string>;
      readonly body: string;
    },
  ) => Promise<{ readonly ok: boolean; readonly json: () => Promise<unknown> }>,
  storage: Pick<Storage, "getItem" | "setItem">,
): Promise<{ readonly token?: string | undefined }> {
  const params = new URLSearchParams(page.location.hash.replace(/^#/, ""));
  const code = params.get(DEV_SIGN_IN.fragment);
  if (code === null) return { token: storage.getItem(DEV_SIGN_IN.storageKey) ?? undefined };
  // The code leaves the address bar first, whatever happens next: it is single use and must not be bookmarked.
  params.delete(DEV_SIGN_IN.fragment);
  const rest = params.toString();
  page.history.replaceState(
    null,
    "",
    `${page.location.pathname}${page.location.search}${rest === "" ? "" : `#${rest}`}`,
  );
  if (!LOOPBACK_HOSTS.includes(page.location.hostname)) return {};
  try {
    const response = await fetcher(DEV_SIGN_IN.path, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ code }),
    });
    const body = response.ok ? ((await response.json()) as { token?: unknown } | null) : null;
    if (typeof body?.token !== "string" || body.token === "") return {};
    storage.setItem(DEV_SIGN_IN.storageKey, body.token);
    return { token: body.token };
  } catch {
    // The dev server is down or refused: the console opens signed out and the sign-in slot shows.
    return {};
  }
}
