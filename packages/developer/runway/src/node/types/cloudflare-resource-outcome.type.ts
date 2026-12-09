/**
 * Stackra file contract:
 * Purpose: `CloudflareResourceOutcome`, what one `runway resources` run found or did for one planned resource: created,
 *          already there, missing (a `plan` run) or only planned (a `--names` run), with a KV namespace's id once known.
 * Boundary: a type only; names and ids, never a secret.
 * Runtime: node
 * Governing contract: ADR 0542 (decisions 3 and 4); STA-3856.
 */
import type { CloudflareResourceKind } from "#core/enums/cloudflare-resource-kind.enum";

/** One resource's outcome. */
export interface CloudflareResourceOutcome {
  /** Queue, bucket or KV namespace. */
  readonly kind: CloudflareResourceKind;
  /** The queue or bucket name, or the KV title. */
  readonly name: string;
  /** `created` by this run, `exists` already, `missing` (a `plan` run found it absent), `planned` (a `--names` run). */
  readonly state: "created" | "exists" | "missing" | "planned";
  /** A KV namespace's id, once known. */
  readonly id?: string;
}
