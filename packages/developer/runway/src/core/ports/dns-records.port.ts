/**
 * Stackra file contract:
 * Purpose: the `DnsRecords` port: the DNS records of the hosts Runway provisions on Cloudflare zones (STA-3856, owner
 *          ruling 2026-12-09 "yes runway owns dns"): find a zone's id by name, list the records at one name, list the
 *          records whose comment carries a text (Runway's mark), and create, update or delete one record.
 * Boundary: an abstract class that is its own token. The port can write any record; the ownership rule is
 *           `planDns`'s, which only plans a write on a record that carries Runway's mark for the same project and
 *           environment, or a byte-identical record it adopts by marking it. Zone settings (the zone itself, DNSSEC,
 *           CAA) are not on the port. Drivers: `cloudflare-api` and `memory` in `@stackra/runway/node`; agents and
 *           tests never point the real one at an account (ADR 0352 decision 6).
 * Runtime: isomorphic
 * Governing contract: STA-3856; ADR 0263 (ports and drivers); ADR 0352 (decision 6).
 */
import { Port } from "@stackra/contracts";

import type { DnsRecord } from "#core/types/dns-record.type";

/** The port that reads and writes DNS records in Cloudflare zones. */
export abstract class DnsRecords extends Port {
  /** The driver's name (`cloudflare-api`, `memory`). */
  abstract readonly driver: string;

  /** The id of the zone named `zone` (`figentra.com`); throws when the account has no such zone. */
  abstract zoneIdOf(zone: string): Promise<string>;

  /** Every record named exactly `name` in the zone, of any type. */
  abstract list(zoneId: string, name: string): Promise<readonly DnsRecord[]>;

  /** Every record in the zone whose comment contains `text`. */
  abstract listCommented(zoneId: string, text: string): Promise<readonly DnsRecord[]>;

  /** Creates `record` (proxied records get Cloudflare's automatic TTL) and answers it with its id. */
  abstract create(record: DnsRecord): Promise<DnsRecord>;

  /** Rewrites the record `id` to `record` (type, content, proxied, comment). */
  abstract update(id: string, record: DnsRecord): Promise<void>;

  /** Deletes the record `id` of zone `zoneId`. */
  abstract remove(zoneId: string, id: string): Promise<void>;
}
