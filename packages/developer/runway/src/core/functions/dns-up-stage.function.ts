/**
 * Stackra file contract:
 * Purpose: `dnsUpStage(sources)`, the DNS stage of `runway up` (STA-3856). DNS is owner-only, so the stage plans and
 *          never applies: it gathers the records every source gives (the Workers Custom Domains of the gateway and the
 *          public members, `workersDnsRecordsOf`; the tunnel hostnames of the compose stage once G1 lands), prints each
 *          one exactly (`CNAME id.staging.figentra.com → <tunnel>.cfargotunnel.com (proxied)`), and stops the run with
 *          `waiting` until the owner says they are applied with `--dns-applied`. The owner's word is kept with the
 *          record lines, so a later run with the same records passes without asking again; a new or changed record asks
 *          again.
 * Boundary: pure; calls no DNS provider and changes no record. Host names and targets only.
 * Runtime: isomorphic
 * Governing contract: STA-3856; owner rule: DNS changes are owner-only, even through OpenTofu.
 */
import { workersDnsRecordsOf } from "#core/functions/workers-dns-records-of.function";
import type { RunwayUpContext } from "#core/types/runway-up-context.type";
import type { RunwayUpDnsRecord } from "#core/types/runway-up-dns-record.type";
import type { RunwayUpStage } from "#core/types/runway-up-stage.type";

/** One source of planned records. */
type DnsSource = (context: RunwayUpContext) => Promise<readonly RunwayUpDnsRecord[]>;

/** The one-line form of a record, exact enough for the owner to type it in. */
function lineOf(record: RunwayUpDnsRecord): string {
  const kind = record.type === "WORKER" ? "Workers Custom Domain" : record.type;
  return `${kind} ${record.name} → ${record.target}${record.proxied ? " (proxied)" : ""} [${record.source}]`;
}

/** Every source's records, as lines, in source order with duplicates dropped. */
async function linesOf(sources: readonly DnsSource[], context: RunwayUpContext): Promise<string[]> {
  const lines: string[] = [];
  for (const source of sources)
    for (const record of await source(context)) {
      const line = lineOf(record);
      if (!lines.includes(line)) lines.push(line);
    }
  return lines;
}

/** The Workers Custom Domains of the context's environment. */
const workersSource: DnsSource = async (context) =>
  workersDnsRecordsOf(context.runway, context.environment);

/**
 * The DNS stage.
 *
 * @param sources - extra record sources after the Workers one (the compose stage's tunnel hostnames).
 * @example
 * const stage = dnsUpStage();
 * (await stage.apply(context)).status; // "waiting" until --dns-applied
 */
export function dnsUpStage(sources: readonly DnsSource[] = []): RunwayUpStage {
  const all = [workersSource, ...sources];
  return {
    name: "dns",
    title: "DNS records, planned for the owner",
    available: true,
    plan: (context) => linesOf(all, context),
    async apply(context) {
      const lines = await linesOf(all, context);
      if (lines.length === 0) return { status: "skipped", detail: "no record to plan", names: [] };
      const applied = context.previous("dns");
      const known =
        applied?.status === "done" && lines.every((line) => applied.names?.includes(line) === true);
      if (context.dnsApplied || known)
        return {
          status: "done",
          detail: `${lines.length} record(s) applied by the owner${known && !context.dnsApplied ? " (unchanged since)" : ""}`,
          names: lines,
        };
      context.log("  DNS is owner-only: apply these records, then rerun with --dns-applied:");
      for (const line of lines) context.log(`    ${line}`);
      return {
        status: "waiting",
        detail: `${lines.length} record(s) wait for the owner`,
        names: lines,
      };
    },
    // The owner's word is the check; the smoke stage proves the hosts answer.
    verify: async () => ({ status: "done", detail: "" }),
  };
}
