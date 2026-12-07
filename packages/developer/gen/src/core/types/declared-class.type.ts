/**
 * Stackra file contract:
 * Purpose: `DeclaredClass`, one class of the member that extends a kind base, as discovery read it from source: its
 *          kind, module, options, partner, constructor tokens, facets, `handle` signature (a listener's event, a
 *          notification's trigger), the refusals its body raises, the workflows it starts, for a query what it reads of
 *          its caller and for a notification its `.mail.tsx` body (STA-3602). Every
 *          identity, binding and manifest entry is derived from these records.
 * Boundary: a type only. Options are read from the heritage clause of the member's own source, never from a `.d.ts`
 *           (ADR 0294 decision 25); a class from a dependency is described by that dependency's manifest instead.
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decisions 4, 16, 17, 20 and 25); ADR 0305 (rules 5 to 9, 31 and 42); ADR 0260
 *                     (decision 4); ADR 0101 (the workflows a class starts).
 */
import type { Deprecation } from "@stackra/contracts";

import type { ClassRef } from "#core/types/class-ref.type";
import type { FacetUse } from "#core/types/facet-use.type";
import type { TokenRef } from "#core/types/token-ref.type";

/** One kind class of the member. */
export interface DeclaredClass {
  /** The class name. */
  readonly name: string;

  /** The kind code its base brands it with (`action`, `service`, `refusal`, ...). */
  readonly kind: string;

  /** The module key that owns it. */
  readonly module: string;

  /** The source file, relative to the member root. */
  readonly file: string;

  /** The specifier generated files import it from. */
  readonly importPath: string;

  /** The constant options of the called base (`Action({ key })`); `{}` for a bare base. */
  readonly options: Readonly<Record<string, unknown>>;

  /** The partner named by the base's type argument (`Policy<Order>`), and the slot of an indexed one. */
  readonly partner?: {
    readonly name: string;
    readonly kind?: string;
    readonly slot?: string;
    readonly from: string;
  };

  /** The class it extends when that is a class, not a kind base: a shape it builds on or the base of an override. */
  readonly base?: ClassRef & { readonly own: boolean };

  /** The constructor tokens, in parameter order. */
  readonly deps: readonly TokenRef[];

  /** The lifetime `@Lifetime(...)` sets; a singleton when absent. */
  readonly lifetime?: string;

  /** Decorators made by `createDecorator` on the class and its members. */
  readonly facets: readonly FacetUse[];

  /** The public instance methods, in source order. */
  readonly methods: readonly string[];

  /**
   * The input and output shape classes of `handle(input): Promise<Output>`; `replica` when the output is
   * `ReplicaPage` from `@stackra/actions` (a replica query, ADR 0338), which has no shape class of the member; `stream`
   * when it is `ReadableStream<…>` (a `stream: true` action's server-sent events, G1b), which has none either. For a
   * listener: `event`, the event class its `handle` parameter is typed with (its own, or a consumed service's from
   * `#stackra/clients/<service>`), or `relay` when that parameter is `EventEnvelope` (every event, envelope only). For a
   * notification: `event`, its trigger, the event class its `recipients` parameter is typed with, which gen's
   * generated listener reacts to (STA-3602); none when that parameter is not an event (a notification sent by hand).
   */
  readonly handle?: {
    readonly input?: string;
    readonly output?: string;
    readonly replica?: true;
    readonly stream?: true;
    readonly event?: ClassRef;
    readonly relay?: true;
  };

  /** The refusal codes the class body raises (`XError.create`, `new XError`, `ctx.authorize`). */
  readonly refusals: readonly string[];

  /**
   * A query's reads of its caller through its `handle` context (`actor`, `scopeId`, `scope`, `authorize`, `deviceId`,
   * `assurance`, `client`), as `ctx.<name>` or a destructuring of it; absent when it reads none. Read by
   * `site_cache_reads_caller` (ADR 0305 rule 31).
   */
  readonly callerReads?: readonly string[];

  /**
   * The workflow classes the class body starts: each name ending in `Workflow` passed first to a `.run(` call
   * (`ctx.run(RefundWorkflow, input)`); absent when it starts none. Read by `checkActionFirst` (ADR 0101).
   */
  readonly workflows?: readonly string[];

  /** Static readonly members and their initializer source (a Permissions class's verbs). */
  readonly statics: Readonly<Record<string, string>>;

  /** The traits of `Model.with(...)`, with their constant arguments. */
  readonly traits: readonly { readonly name: string; readonly args: readonly unknown[] }[];

  /** The identity `@Renamed(old)` records. */
  readonly renamed?: string;

  /** The deprecation `@Deprecated({ since, sunset, replacement })` records (ADR 0131 decision 4, STA-2836). */
  readonly deprecated?: Deprecation;

  /** Set when the class is `abstract`: a kind base other classes extend, never built, so never a driver candidate. */
  readonly abstract?: true;

  /** A model whose base is `Model.global(...)`: global by design, no scope column (ADR 0210; stackra-258). */
  readonly global?: true;

  /**
   * A notification's mail body: the class component its sibling `<stem>.mail.tsx` exports (`OrderReceiptMail` beside
   * `order-receipt.notification.ts`), which gen registers with `registerNotificationMails` (STA-3602); none when the
   * notification has no `.mail.tsx`.
   */
  readonly mail?: ClassRef;
}
