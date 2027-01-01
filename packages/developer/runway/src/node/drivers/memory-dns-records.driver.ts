/**
 * Stackra file contract:
 * Purpose: `MemoryDnsRecordsDriver`, the `memory` driver of the `DnsRecords` port (STA-3856): zones and their records
 *          in maps, for unit tests and dry runs, recording every call so a test can see what a run would write.
 * Boundary: no network, no credential. Ids are `rec-<n>`.
 * Runtime: node
 * Governing contract: STA-3856; ADR 0263.
 */
import { Driver } from "@stackra/container";

import { RunwayUnresolvedError } from "#core/errors/runway-unresolved.error";
import { DnsRecords } from "#core/ports/dns-records.port";
import type { DnsRecord } from "#core/types/dns-record.type";

/**
 * DNS records in memory.
 *
 * @example
 * const dns = Object.assign(new MemoryDnsRecordsDriver(), { zones: { "figentra.com": "c096e36a7cf9d69ff21a812025c9ad6a" } });
 * await dns.create({ zoneId: "c096…", name: "id.staging.figentra.com", type: "CNAME", content: "…", proxied: true });
 * dns.calls; // ["create CNAME id.staging.figentra.com"]
 */
export class MemoryDnsRecordsDriver extends Driver(DnsRecords) {
  /** The driver's name. */
  readonly driver: string = "memory";

  /** Every record, by id. */
  readonly records = new Map<string, DnsRecord>();

  /** Every write, in order (`create CNAME id.staging.figentra.com`, `update rec-1`, `delete rec-2`). */
  readonly calls: string[] = [];

  /** Zone name to zone id; a test sets it. */
  zones: Readonly<Record<string, string>> = {};

  /** Seeds a record as if it existed already (made by hand, or by an earlier run); answers it with its id. */
  seed(record: DnsRecord): DnsRecord {
    const stored = { ...record, id: record.id ?? `rec-${this.records.size + 1}` };
    this.records.set(stored.id, stored);
    return stored;
  }

  /** The zone's id. */
  override async zoneIdOf(zone: string): Promise<string> {
    const id = this.zones[zone];
    if (id === undefined) throw new RunwayUnresolvedError(`DNS: no zone ${zone}`);
    return id;
  }

  /** Every record named `name` in the zone. */
  override async list(zoneId: string, name: string): Promise<readonly DnsRecord[]> {
    return [...this.records.values()].filter(
      (record) => record.zoneId === zoneId && record.name === name,
    );
  }

  /** Every record in the zone whose comment contains `text`. */
  override async listCommented(zoneId: string, text: string): Promise<readonly DnsRecord[]> {
    return [...this.records.values()].filter(
      (record) => record.zoneId === zoneId && (record.comment ?? "").includes(text),
    );
  }

  /** Stores a new record. */
  override async create(record: DnsRecord): Promise<DnsRecord> {
    this.calls.push(`create ${record.type} ${record.name}`);
    const { id: _ignored, ...fresh } = record;
    return this.seed(fresh);
  }

  /** Rewrites a stored record. */
  override async update(id: string, record: DnsRecord): Promise<void> {
    this.calls.push(`update ${id}`);
    if (!this.records.has(id)) throw new RunwayUnresolvedError(`DNS: no record ${id}`);
    this.records.set(id, { ...record, id });
  }

  /** Removes a stored record. */
  override async remove(_zoneId: string, id: string): Promise<void> {
    this.calls.push(`delete ${id}`);
    this.records.delete(id);
  }
}
