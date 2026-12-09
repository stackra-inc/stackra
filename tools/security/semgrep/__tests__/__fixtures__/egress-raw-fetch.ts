/**
 * Stackra file contract:
 * Purpose: Semgrep test fixture for `stackra.egress-raw-fetch` (`ruleid:` lines must match, `ok:` lines must not).
 * Boundary: never imported or run; `semgrep --test` reads it (`pnpm security:sast --test`).
 * Runtime: none
 * Governing contract: tools/security/semgrep/rules/egress-raw-fetch.yml; ADR 0546; STA-3983.
 */
declare function egressFetch(input: string, init?: object): Promise<Response>;
declare const endpoint: { readonly url: string };

export async function rawPost(body: string): Promise<number> {
  // ruleid: stackra.egress-raw-fetch
  const response = await fetch(endpoint.url, { method: "POST", body });
  return response.status;
}

export async function globalPost(): Promise<number> {
  // ruleid: stackra.egress-raw-fetch
  const response = await globalThis.fetch(endpoint.url);
  return response.status;
}

export async function guardedPost(body: string): Promise<number> {
  // ok: stackra.egress-raw-fetch
  const response = await egressFetch(endpoint.url, { method: "POST", body });
  return response.status;
}

export class Reader {
  private readonly fetcher = (url: string): Promise<Response> => egressFetch(url);

  async read(): Promise<number> {
    // ok: stackra.egress-raw-fetch
    return (await this.fetcher(endpoint.url)).status;
  }
}
