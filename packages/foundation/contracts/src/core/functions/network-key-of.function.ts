/**
 * Stackra file contract:
 * Purpose: `networkKeyOf`, the per-network counter key of a caller's network address, for the emailed sign-in code
 *          send limits (STA-3683) and the action pipeline's anonymous and per-address rate-limit buckets (STA-3968,
 *          moved here from `@stackra/identity` so `@stackra/actions` reaches it): an IPv4 address as it is, and an IPv6 address cut to its `/64` prefix, because one home
 *          or one cloud machine is handed a whole `/64` and can send each request from a new address in it. Without
 *          the cut the per-network limit (20 in ten minutes by default) would hold only for IPv4 callers.
 * Boundary: internal and pure; no lookup. An IPv4-mapped IPv6 address (`::ffff:192.0.2.1`) counts as its IPv4
 *           address, so one caller cannot double its quota by switching forms. A zone (`%eth0`) is dropped. Text that
 *           is neither form is kept lower-cased and trimmed, so a malformed edge header still counts somewhere and
 *           never throws. The answer is used inside a counter key only; it is never logged.
 * Runtime: isomorphic
 * Governing contract: STA-3683; STA-3968 (ADR 0217 amendment of 2026-12-09); RFC 4291 section 2.2 (IPv6 text forms); RFC 4291 section 2.5.4 (the `/64` subnet).
 */

/** An IPv4 address in dotted-quad form. */
const IPV4 = /^(?:\d{1,3}\.){3}\d{1,3}$/;

/** One IPv6 group: one to four hex digits. */
const GROUP = /^[0-9a-f]{1,4}$/;

/** The groups of one side of `::` (a trailing dotted IPv4 part as two groups), or `null` when one is malformed. */
function sideOf(part: string | undefined): number[] | null {
  if (part === undefined || part === "") return [];
  const out: number[] = [];
  const pieces = part.split(":");
  for (const [index, piece] of pieces.entries()) {
    // A dotted IPv4 tail (`::ffff:192.0.2.1`) is the last 32 bits.
    if (index === pieces.length - 1 && IPV4.test(piece)) {
      const octets = piece.split(".").map(Number);
      if (octets.some((octet) => octet > 255)) return null;
      const [a = 0, b = 0, c = 0, d = 0] = octets;
      out.push(a * 256 + b, c * 256 + d);
    } else if (GROUP.test(piece)) {
      out.push(Number.parseInt(piece, 16));
    } else {
      return null;
    }
  }
  return out;
}

/** The eight 16-bit groups of an IPv6 address, as numbers, or `null` when `text` is not one; expands `::`. */
function groupsOf(text: string): number[] | null {
  const halves = text.split("::");
  if (halves.length > 2) return null;
  const head = sideOf(halves[0]);
  const tail = sideOf(halves[1]);
  if (head === null || tail === null) return null;
  if (halves.length === 1) return head.length === 8 ? head : null;
  const missing = 8 - head.length - tail.length;
  return missing < 1 ? null : [...head, ...Array<number>(missing).fill(0), ...tail];
}

/**
 * The counter key of the network address `network`: IPv4 as it is, IPv6 as its `/64` prefix.
 *
 * @example
 * networkKeyOf("203.0.113.7"); // "203.0.113.7"
 * networkKeyOf("2001:db8:1:2:aaaa::1"); // "2001:db8:1:2::/64"
 * networkKeyOf("::ffff:192.0.2.1"); // "192.0.2.1"
 */
export function networkKeyOf(network: string): string {
  const text = network.trim().toLowerCase().replace(/%.*$/, "");
  if (!text.includes(":")) return text;
  const groups = groupsOf(text);
  if (groups === null) return text;
  // ::ffff:a.b.c.d, the IPv4-mapped form: the IPv4 address it carries.
  if (groups.slice(0, 5).every((group) => group === 0) && groups[5] === 0xff_ff) {
    const [, , , , , , high = 0, low = 0] = groups;
    return [high >> 8, high & 255, low >> 8, low & 255].join(".");
  }
  return `${groups
    .slice(0, 4)
    .map((group) => group.toString(16))
    .join(":")}::/64`;
}
