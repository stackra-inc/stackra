/**
 * Stackra file contract:
 * Purpose: `dohResolver(endpoint, send)`, a resolver that asks a DNS-over-HTTPS service (RFC 8484's JSON form, as
 *          Cloudflare's `1.1.1.1` answers it) for a name's A and AAAA records: the Workers runtime's resolver, where no
 *          system resolver exists.
 * Boundary: both queries go to the fixed `endpoint`, never to a host the caller chose. A failed query, an answer that
 *           is not JSON or a DNS status other than NOERROR rejects, so `assertEgress` refuses the name (`unresolved`).
 *           CNAME records in the answer are skipped; their final A and AAAA records are kept.
 * Runtime: isomorphic
 * Governing contract: ADR 0546 (decision 4); RFC 8484.
 */
import type { EgressAddress } from "#core/types/egress-address.type";

/** Cloudflare's DNS-over-HTTPS endpoint. */
const CLOUDFLARE_DOH = "https://cloudflare-dns.com/dns-query";

/** The record types asked for, with their family. */
const RECORD_TYPES = [
  { type: "A", code: 1, family: 4 },
  { type: "AAAA", code: 28, family: 6 },
] as const;

/** The JSON answer of a DNS-over-HTTPS query. */
interface DohAnswer {
  readonly Status?: number;
  readonly Answer?: readonly { readonly type?: number; readonly data?: string }[];
}

/**
 * A resolver over DNS over HTTPS.
 *
 * @param endpoint - the service; Cloudflare's when absent.
 * @param send - the fetch to query it with; the platform's when absent (tests pass a fake).
 * @example
 * const addresses = await dohResolver()("hooks.acme.example");
 */
export function dohResolver(
  endpoint: string = CLOUDFLARE_DOH,
  send: (request: Request) => Promise<Response> = (request) => globalThis.fetch(request),
): (host: string) => Promise<readonly EgressAddress[]> {
  return async (host) => {
    const answers = await Promise.all(
      RECORD_TYPES.map(async ({ type, code, family }) => {
        const url = new URL(endpoint);
        url.searchParams.set("name", host);
        url.searchParams.set("type", type);
        const response = await send(
          new Request(url, { headers: { accept: "application/dns-json" } }),
        );
        if (!response.ok) throw new TypeError(`DNS over HTTPS answered ${response.status}`);
        const answer = (await response.json()) as DohAnswer;
        if ((answer.Status ?? 0) !== 0) throw new TypeError(`DNS status ${answer.Status}`);
        return (answer.Answer ?? []).flatMap((record): EgressAddress[] =>
          record.type === code && typeof record.data === "string"
            ? [{ address: record.data, family }]
            : [],
        );
      }),
    );
    return answers.flat();
  };
}
