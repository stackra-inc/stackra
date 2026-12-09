/**
 * Stackra file contract:
 * Purpose: `MemoryComposeHostDriver`, the in-memory driver of the `ComposeHost` port (STA-3856 gap G1), for tests and
 *          for `runway up` rehearsals: it keeps each stack's stored revisions (Compose text and names), its live
 *          revision and history, which revision runs, and a log of every up by revision and NAMES. A test marks a
 *          revision unhealthy with `unhealthy.add(revision)` and puts a file a service wrote in `files`; an up whose values miss a name the revision reads fails
 *          as Compose's `${NAME:?…}` would.
 * Boundary: calls nothing outside the process. Values are checked for presence and dropped: the driver keeps names
 *           only, so a test can prove which names reached the host without any value being kept.
 * Runtime: node
 * Governing contract: ADR 0173; ADR 0263; STA-3856.
 */
import { Driver } from "@stackra/container";

import { RunwayUnresolvedError } from "#core/errors/runway-unresolved.error";
import { ComposeHost } from "#core/ports/compose-host.port";
import type { ComposeHostState } from "#core/types/compose-host-state.type";
import type { ComposeStackPlan } from "#core/types/compose-stack-plan.type";
import type { ComposeUpResult } from "#core/types/compose-up-result.type";

/** One stack's state on the fake host. */
type StackState = {
  /** Stored revisions: the Compose text and the vault names. */
  readonly revisions: Map<string, { readonly compose: string; readonly names: readonly string[] }>;
  /** The recorded live revision. */
  current: string | null;
  /** The recorded good revisions, oldest first. */
  history: string[];
  /** The revision whose containers run now. */
  running: string | null;
};

/**
 * A Compose host in memory.
 *
 * @example
 * const host = new MemoryComposeHostDriver();
 * host.unhealthy.add(plan.revision);
 * await host.up(plan, plan.revision, values); // { healthy: false, … }
 */
export class MemoryComposeHostDriver extends Driver(ComposeHost) {
  /** Each stack's state, by Compose project. */
  readonly stacks = new Map<string, StackState>();

  /** Revisions whose up comes back unhealthy. */
  readonly unhealthy = new Set<string>();

  /** Files services wrote, by `<project>:<service>:<file>`; a test puts an output's placeholder here. */
  readonly files = new Map<string, string>();

  /** Every up, in order: the project, the revision and the names it was handed (never a value). */
  readonly ups: { project: string; revision: string; names: string[] }[] = [];

  /** Answers the recorded live revision and history. */
  override async state(plan: ComposeStackPlan): Promise<ComposeHostState> {
    const stack = this.stackOf(plan);
    return { current: stack.current, history: [...stack.history] };
  }

  /** Stores the revision unless it is stored. */
  override async store(plan: ComposeStackPlan): Promise<void> {
    const stack = this.stackOf(plan);
    if (!stack.revisions.has(plan.revision))
      stack.revisions.set(plan.revision, { compose: plan.compose, names: [...plan.secrets] });
  }

  /**
   * Runs the stored revision: unhealthy when a test marked it so.
   *
   * @throws RunwayUnresolvedError when the revision is not stored or a name it reads was not handed in.
   */
  override async up(
    plan: ComposeStackPlan,
    revision: string,
    values: ReadonlyMap<string, string>,
  ): Promise<ComposeUpResult> {
    const stack = this.stackOf(plan);
    const stored = stack.revisions.get(revision);
    if (stored === undefined)
      throw new RunwayUnresolvedError(`revision ${revision} is not stored on this host`);
    const missing = stored.names.filter((name) => !values.has(name));
    if (missing.length > 0)
      throw new RunwayUnresolvedError(
        `compose refused revision ${revision}: ${missing.join(", ")} not set`,
      );
    // Names only: the values are dropped here.
    this.ups.push({ project: plan.project, revision, names: [...values.keys()] });
    stack.running = revision;
    const health = this.unhealthy.has(revision) ? "unhealthy" : "healthy";
    return {
      healthy: health === "healthy",
      services: plan.services.map(({ name }) => ({ service: name, state: "running", health })),
    };
  }

  /** Records the live revision and history, and drops stored revisions neither names. */
  override async record(
    plan: ComposeStackPlan,
    revision: string,
    history: readonly string[],
  ): Promise<void> {
    const stack = this.stackOf(plan);
    stack.current = revision;
    stack.history = [...history];
    const kept = new Set([revision, ...history]);
    // Deleting the entry being visited is safe while iterating a Map.
    for (const stored of stack.revisions.keys())
      if (!kept.has(stored)) stack.revisions.delete(stored);
  }

  /** The file a test put in for the service, or `null`. */
  override async read(
    plan: ComposeStackPlan,
    service: string,
    file: string,
  ): Promise<string | null> {
    return this.files.get(`${plan.project}:${service}:${file}`) ?? null;
  }

  /**
   * The names stored with `revision`.
   *
   * @throws RunwayUnresolvedError when the revision is not stored.
   */
  override async names(plan: ComposeStackPlan, revision: string): Promise<readonly string[]> {
    const stored = this.stackOf(plan).revisions.get(revision);
    if (stored === undefined)
      throw new RunwayUnresolvedError(`revision ${revision} is not stored on this host`);
    return stored.names;
  }

  /** The stack's state, made on first use. */
  private stackOf(plan: ComposeStackPlan): StackState {
    let stack = this.stacks.get(plan.project);
    if (stack === undefined) {
      stack = { revisions: new Map(), current: null, history: [], running: null };
      this.stacks.set(plan.project, stack);
    }
    return stack;
  }
}
