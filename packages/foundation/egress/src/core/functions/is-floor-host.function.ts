/**
 * Stackra file contract:
 * Purpose: `isFloorHost(host, extra)`, whether a host is on the platform floor no egress policy can open (ADR 0543
 *          decision 4): loopback, private, carrier-grade NAT, link-local (cloud metadata at `169.254.169.254` and
 *          `fd00:ec2::254`), multicast and reserved IPv4 and IPv6 addresses, IPv4 hidden in IPv6 (mapped, NAT64),
 *          local names (`localhost`, `*.localhost`, `*.local`, `*.internal` such as `metadata.google.internal`,
 *          `*.arpa`), and the deployment's own `extra` entries (its control plane).
 * Boundary: pure. It reads the host as the WHATWG URL parser leaves it (so `0x7f.1`, `2130706433` and other IPv4
 *           spellings are already dotted quads, and IPv6 is compressed hex), and a resolved address as a resolver
 *           answers it. It cannot see what a public name resolves to: `assertEgress` resolves the name and passes every
 *           address through here (ADR 0546). Moved from @stackra/sandbox, which re-exports it.
 * Runtime: isomorphic
 * Governing contract: ADR 0543 (decision 4: the floor); ADR 0546 (one egress guard); RFC 6890 (special-purpose
 *                     address registries).
 */
import { matchesHost } from "#core/functions/matches-host.function";

/** Local names that never leave the host or its network. */
const LOCAL_NAMES = ["localhost", "*.localhost", "*.local", "*.internal", "*.arpa"];

/** IPv4 ranges on the floor, as [first octets as a number, prefix length]. */
const IPV4_FLOOR: readonly (readonly [number, number])[] = [
  [0x00_00_00_00, 8], // "this" network
  [0x0a_00_00_00, 8], // private
  [0x64_40_00_00, 10], // carrier-grade NAT
  [0x7f_00_00_00, 8], // loopback
  [0xa9_fe_00_00, 16], // link-local, cloud metadata
  [0xac_10_00_00, 12], // private
  [0xc0_00_00_00, 24], // IETF protocol assignments
  [0xc0_00_02_00, 24], // documentation
  [0xc0_a8_00_00, 16], // private
  [0xc6_12_00_00, 15], // benchmarking
  [0xc6_33_64_00, 24], // documentation
  [0xcb_00_71_00, 24], // documentation
  [0xe0_00_00_00, 4], // multicast
  [0xf0_00_00_00, 4], // reserved and broadcast
];

/** A dotted-quad IPv4 address as a number, or `undefined` when `host` is not one. */
function ipv4Of(host: string): number | undefined {
  const parts = host.split(".");
  if (parts.length !== 4 || !parts.every((part) => /^\d{1,3}$/.test(part))) return undefined;
  const octets = parts.map(Number);
  if (octets.some((octet) => octet > 255)) return undefined;
  return octets.reduce((value, octet) => value * 256 + octet, 0);
}

/** Whether the IPv4 address `value` lies in a floor range. */
function isFloorIpv4(value: number): boolean {
  return IPV4_FLOOR.some(([network, bits]) => {
    const size = 2 ** (32 - bits);
    return value >= network && value < network + size;
  });
}

/** The eight 16-bit groups of an IPv6 address, or `undefined` when `host` is not one. */
function ipv6Of(host: string): number[] | undefined {
  const bare = host.startsWith("[") && host.endsWith("]") ? host.slice(1, -1) : host;
  if (!bare.includes(":") || !/^[0-9a-f:.]+$/i.test(bare)) return undefined;
  // A trailing dotted quad (`::ffff:1.2.3.4`) becomes two groups.
  const quad = /(\d+\.\d+\.\d+\.\d+)$/.exec(bare)?.[1];
  const tail = quad === undefined ? undefined : ipv4Of(quad);
  const text =
    quad === undefined || tail === undefined
      ? bare
      : `${bare.slice(0, -quad.length)}${(tail >>> 16).toString(16)}:${(tail & 0xff_ff).toString(16)}`;
  const halves = text.split("::");
  if (halves.length > 2) return undefined;
  const head = halves[0] === "" ? [] : (halves[0] ?? "").split(":");
  const rest = halves.length === 2 && halves[1] !== "" ? (halves[1] ?? "").split(":") : [];
  const missing = 8 - head.length - rest.length;
  if (missing < 0 || (halves.length === 1 && missing !== 0)) return undefined;
  const groups = [...head, ...Array.from({ length: missing }, () => "0"), ...rest].map((group) =>
    Number.parseInt(group, 16),
  );
  return groups.length === 8 && groups.every((group) => group >= 0 && group <= 0xff_ff)
    ? groups
    : undefined;
}

/** Whether the IPv6 address `groups` is on the floor, the IPv4 inside it included. */
function isFloorIpv6(groups: readonly number[]): boolean {
  const [g0 = 0, g1 = 0, g2 = 0, g3 = 0, g4 = 0, g5 = 0, g6 = 0, g7 = 0] = groups;
  const embedded = g6 * 0x1_00_00 + g7;
  if ([g0, g1, g2, g3, g4, g5, g6].every((group) => group === 0) && g7 <= 1) return true; // :: and ::1
  if ([g0, g1, g2, g3, g4].every((group) => group === 0) && g5 === 0xff_ff)
    return isFloorIpv4(embedded); // IPv4-mapped
  if ([g0, g1, g2, g3, g4, g5].every((group) => group === 0)) return isFloorIpv4(embedded); // IPv4-compatible
  if (g0 === 0x64 && g1 === 0xff_9b) return isFloorIpv4(embedded); // NAT64
  if ((g0 & 0xfe_00) === 0xfc_00) return true; // unique local, fd00:ec2::254 included
  if ((g0 & 0xff_c0) === 0xfe_80) return true; // link-local
  if ((g0 & 0xff_00) === 0xff_00) return true; // multicast
  if (g0 === 0x20_01 && g1 === 0x0d_b8) return true; // documentation
  return false;
}

/**
 * Whether `host` is on the floor.
 *
 * @param host - the URL's hostname (IPv6 with or without brackets).
 * @param extra - the deployment's own floor entries (exact names or `*.` wildcards).
 * @example
 * isFloorHost("169.254.169.254", []); // true
 * isFloorHost("api.github.com", ["*.control.example"]); // false
 */
export function isFloorHost(host: string, extra: readonly string[]): boolean {
  const name = host.trim().toLowerCase().replace(/\.$/, "");
  if (name === "") return true;
  const ipv4 = ipv4Of(name);
  if (ipv4 !== undefined) return isFloorIpv4(ipv4);
  const ipv6 = ipv6Of(name);
  if (ipv6 !== undefined) return isFloorIpv6(ipv6);
  return [...LOCAL_NAMES, ...extra].some((entry) => matchesHost(name, entry));
}
