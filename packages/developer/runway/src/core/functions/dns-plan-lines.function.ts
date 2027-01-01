/**
 * Stackra file contract:
 * Purpose: `dnsPlanLines(plan)`, a `runway dns` plan as the lines `runway dns plan`, `apply` and the DNS stage of
 *          `runway up` print (STA-3856): one per change, `<kind> <record|ingress> <detail>`, then a count of each kind,
 *          so every record is shown, exactly, before it is applied.
 * Boundary: pure; names, targets and ids only.
 * Runtime: isomorphic
 * Governing contract: STA-3856 (owner ruling 2026-12-09: `runway plan` and `runway up` show each record before
 *                     applying it).
 */
import { Enum } from "@stackra/contracts";

import { DnsChangeKind } from "#core/enums/dns-change-kind.enum";
import type { DnsPlan } from "#core/types/dns-plan.type";

/** The width of the kind column: the longest kind (`create`, `update`, `delete`, `refuse`). */
const KIND = Math.max(...Enum.values(DnsChangeKind).map((kind) => kind.length));

/**
 * The plan's lines.
 *
 * @example
 * dnsPlanLines(plan);
 * // ["adopt  record  CNAME id.staging.figentra.com → 61de….cfargotunnel.com (proxied): identical record …",
 * //  "create ingress id.staging.figentra.com → http://zitadel:8080 (http2Origin) on tunnel ops-figentra, before …",
 * //  "dns staging: 1 adopt, 1 create"]
 */
export function dnsPlanLines(plan: DnsPlan): string[] {
  const lines = plan.changes.map(
    (change) => `${change.kind.padEnd(KIND)} ${change.subject.padEnd(7)} ${change.detail}`,
  );
  const counts = Enum.values(DnsChangeKind)
    .map((kind) => [kind, plan.changes.filter((change) => change.kind === kind).length] as const)
    .filter(([, count]) => count > 0)
    .map(([kind, count]) => `${count} ${kind}`);
  lines.push(
    `dns ${plan.environment}: ${counts.length === 0 ? "nothing to plan" : counts.join(", ")}`,
  );
  return lines;
}
