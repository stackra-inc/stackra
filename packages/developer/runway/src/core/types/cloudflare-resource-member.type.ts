/**
 * Stackra file contract:
 * Purpose: `CloudflareResourceMember`, what `cloudflareResourcePlanOf` reads of one Worker member: its runway key, its
 *          parsed `targets.cloudflare-workers.members.<key>` block, gen's facts for a generated service, and the parsed
 *          `wrangler.jsonc` of a hand-written member.
 * Boundary: a type only. The caller reads the files (`readCloudflareResourcePlan`), so the plan stays pure.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (decision 2); ADR 0352 (decision 1); STA-3856.
 */
import type { CloudflareWorkersSettings } from "#core/types/cloudflare-workers-settings.type";
import type { WorkerBuildFacts } from "#core/types/worker-build-facts.type";

/** One Worker member as the resource plan reads it. */
export interface CloudflareResourceMember {
  /** The runway member key (`identity`). */
  readonly key: string;
  /** The member's parsed block of `targets.cloudflare-workers.members`. */
  readonly settings: CloudflareWorkersSettings["members"][string];
  /** gen's facts, for a member with a `service` block; undefined when no export has run yet. */
  readonly facts?: WorkerBuildFacts | undefined;
  /** The member's own `wrangler.jsonc`, parsed, for a hand-written member; undefined when it has none. */
  readonly wrangler?: Readonly<Record<string, unknown>> | undefined;
}
