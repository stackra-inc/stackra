/**
 * Stackra file contract:
 * Purpose: `AccessLogExplorer`, the runtime half of `@AccessLogged`: at bootstrap it finds every built instance whose
 *          class carries the facet, through the container's `DiscoveryService`, and wraps each method the class
 *          declares, so every call writes one access record.
 * Boundary: registration only; no global registry at import time. The decorator is its own metadata key, so the
 *           Explorer and gen look up the same thing, and the conformance test proves they agree. Inherited methods are
 *           not wrapped. The running call's id, actor and tenant come from `RequestContext`, which throws outside an action or
 *           query call (a missing context is a bug, never an anonymous read). An async method resolves only once its
 *           record is written, so for a class that fails closed (ADR 0409) a lost record withholds the result with
 *           `access_log_write_failed`. A synchronous method stays synchronous: its record is written without being
 *           awaited, so it cannot be held back (its failure is still logged); a fail-closed read is written async.
 *           After wrapping, it is also the boot check of the write audit (STA-3977 F2): when the bound `AuditTrail` is
 *           `PostgresAuditTrailDriver`, it awaits the driver's `ready()`, so a deployed service with no platform audit
 *           chain or a malformed chain key fails boot. The trail is read from the container (an optional trailing
 *           parameter, never an injected port: a port nobody binds would fail boot).
 * Runtime: node
 * Governing contract: ADR 0144 as amended by 0294 (Explorers, `src/<entry>/<pkg>.explorer.ts`); ADR 0294 (decisions 6
 *                     and 15); ADR 0212 (decision 5); ADR 0005 (no reflect-metadata); ADR 0409 (fail closed);
 *                     ADR 0212 (amendment of 2026-12-09); STA-3977.
 */
import type { RequestContext } from "@stackra/actions";
import { AuditTrail } from "@stackra/actions/contracts";
import { Explorer } from "@stackra/container";
import type { Container, DiscoveryService } from "@stackra/container";

import { AccessLogged } from "#core/decorators/access-logged.decorator";
import type { AccessLogService } from "#core/services/access-log.service";
import { PostgresAuditTrailDriver } from "#node/drivers/postgres-audit-trail.driver";

/** A method of a logged instance, as the wrapper calls it. */
type Method = (...args: unknown[]) => unknown;

/** The methods the instance's own class declares, in source order: no getter, no constructor. */
function declaredMethods(instance: object): [name: string, method: Method][] {
  const prototype = Object.getPrototypeOf(instance) as object;
  return Object.getOwnPropertyNames(prototype).flatMap((name): [string, Method][] => {
    const value: unknown = Object.getOwnPropertyDescriptor(prototype, name)?.value;
    return name !== "constructor" && typeof value === "function" ? [[name, value as Method]] : [];
  });
}

/**
 * Wraps the declared methods of every `@AccessLogged` instance, once per container.
 *
 * @example
 * await app.get(CustomerReads).view("cus_1"); // one record: CustomerReads.view, subjects ["cus_1"]
 */
export class AccessLogExplorer extends Explorer {
  /** Lists the instances whose class carries the facet, with its options. */
  private readonly discovery: DiscoveryService;

  /** Writes each record; rejects only for a class that fails closed. */
  private readonly log: AccessLogService;

  /** The running call's id and actor. */
  private readonly request: RequestContext;

  /** Where the bound `AuditTrail` is read from at bootstrap, when bound. */
  private readonly container: Container | undefined;

  /**
   * @param discovery - lists the instances whose class carries the facet.
   * @param log - writes each record.
   * @param request - the running call's context, read when a wrapped method is called.
   * @param container - the container the bound `AuditTrail` is read from at bootstrap; a test may leave it out.
   */
  constructor(
    discovery: DiscoveryService,
    log: AccessLogService,
    request: RequestContext,
    container?: Container,
  ) {
    super();
    this.discovery = discovery;
    this.log = log;
    this.request = request;
    this.container = container;
  }

  /**
   * Wraps each declared method so its record is written once the call settles; a call that throws is still
   * recorded, against its arguments only. Then runs the write audit's boot check.
   *
   * @throws PlatformAuditScopeMissingError in a deployed environment whose Postgres audit trail has no platform chain.
   */
  async onApplicationBootstrap(): Promise<void> {
    this.wrap();
    const trail =
      this.container?.has(AuditTrail) === true ? this.container.get(AuditTrail) : undefined;
    if (trail instanceof PostgresAuditTrailDriver) await trail.ready();
  }

  /** What is wrapped, as `<Class>.<method>`; the conformance test compares it with gen's list. */
  targets(): readonly string[] {
    return this.discovery
      .classesWith(AccessLogged)
      .flatMap(({ instance, className }) =>
        declaredMethods(instance).map(([method]) => `${className}.${method}`),
      );
  }

  /** Wraps the declared methods of every `@AccessLogged` instance. */
  private wrap(): void {
    for (const { instance, className, options } of this.discovery.classesWith(AccessLogged)) {
      const slots = instance as Record<string, Method>;
      for (const [method, declared] of declaredMethods(instance)) {
        const original = declared.bind(instance);
        const target = `${className}.${method}`;
        slots[method] = (...args: unknown[]): unknown => {
          const { callId, actor, scopeId } = this.request.current();
          const write = (values: readonly unknown[]) =>
            this.log.record(callId, actor, target, options, values, scopeId);
          let result: unknown;
          try {
            result = original(...args);
          } catch (error) {
            void write(args).catch(() => undefined);
            throw error;
          }
          if (!(result instanceof Promise)) {
            // The value is already returned, so only an async method can be held back; the failure is logged.
            void write([...args, result]).catch(() => undefined);
            return result;
          }
          return result.then(
            async (value: unknown) => {
              await write([...args, value]); // a fail-closed class rejects here: the value is not served
              return value;
            },
            async (error: unknown) => {
              await write(args).catch(() => undefined); // the call's own error stands
              throw error;
            },
          );
        };
      }
    }
  }
}
