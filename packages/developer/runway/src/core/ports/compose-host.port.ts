/**
 * Stackra file contract:
 * Purpose: the `ComposeHost` port (STA-3856 gap G1): one machine that runs Compose stacks. It reports a stack's
 *          revisions, stores a revision's Compose file and its secret NAMES, runs `docker compose up --wait` for a
 *          revision with the secret values it is handed, records which revision is live with its history, reads a file a running service wrote (an output, such as
 *          ZITADEL's first-instance token, which the caller copies into the vault), and answers
 *          the names a stored revision needs, so a rollback can read them from the vault again.
 * Boundary: an abstract class that is its own token. The `ssh` driver (`SshComposeHostDriver`, `./node`) runs each step
 *           as a shell script sent on the SSH session's standard input, so a value lives only in the remote shell's
 *           memory and the containers' environment: never in a file Runway writes, an argument or a log line. The
 *           `memory` driver keeps state in the process for tests. Every method is idempotent: storing a revision twice,
 *           or recording the live one again, changes nothing.
 * Runtime: isomorphic
 * Governing contract: ADR 0173 (secrets are names; values only where they are used); ADR 0263 (ports resolve by type);
 *                     ADR 0294 R3 and ADR 0305 rule 3 (the `Driver(Port)` base); STA-3856.
 */
import { Port } from "@stackra/contracts";

import type { ComposeHostState } from "#core/types/compose-host-state.type";
import type { ComposeStackPlan } from "#core/types/compose-stack-plan.type";
import type { ComposeUpResult } from "#core/types/compose-up-result.type";

/** A machine that runs Compose stacks. */
export abstract class ComposeHost extends Port {
  /** The stack's live revision and its good revisions, oldest first. */
  abstract state(plan: ComposeStackPlan): Promise<ComposeHostState>;

  /** Stores `plan.compose` and `plan.secrets` (names only) as revision `plan.revision`; a stored one is left as is. */
  abstract store(plan: ComposeStackPlan): Promise<void>;

  /**
   * Runs `docker compose up --wait` for the stored `revision` of the plan's stack, with `values` (vault name to value)
   * in the Compose process's environment only, and answers each service's state.
   */
  abstract up(
    plan: ComposeStackPlan,
    revision: string,
    values: ReadonlyMap<string, string>,
  ): Promise<ComposeUpResult>;

  /** Records `revision` as live with `history` (oldest first), and removes stored revisions no longer listed. */
  abstract record(
    plan: ComposeStackPlan,
    revision: string,
    history: readonly string[],
  ): Promise<void>;

  /**
   * The content of `file` inside the running `service` container of the plan's revision, or `null` when the service
   * wrote no such file. The caller writes it into the vault by name and never prints it.
   */
  abstract read(plan: ComposeStackPlan, service: string, file: string): Promise<string | null>;

  /** The vault names stored revision `revision` reads. */
  abstract names(plan: ComposeStackPlan, revision: string): Promise<readonly string[]>;
}
