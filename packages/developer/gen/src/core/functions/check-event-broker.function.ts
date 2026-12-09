/**
 * Stackra file contract:
 * Purpose: `checkEventBroker`, the finding `outbox_broker_in_memory`: a service that declares @stackra/outbox, in an
 *          environment of its runway where `outbox.publisher` is `broker` (its default) while `queue.broker.driver`
 *          is `memory` (its default when unset). The outbox relay then hands each integration event to the
 *          in-process memory broker, which no inbox subscribes to, and deletes the row, so the event is lost without
 *          an error, and the broker keeps every message for the life of the process (STA-3846). A deployed
 *          environment (`preview`, `staging`, `production`) is refused; `dev` gets a warning, since a local run may
 *          not need its events delivered. One finding per environment.
 * Boundary: pure; reads `ir.runwayConfig` (the root's `defaults.service.config` with the member's own `config` over
 *           it, ADR 0296) and nothing else, so a value a host sets in code (an `OutboxConfig` override) is not seen:
 *           runway is the last layer and wins at run time. An environment that sets no config at all is not in
 *           `ir.runwayConfig`, so it is not checked. A config key may itself hold a dot (`queue.broker`), so the
 *           longest key the reference starts with wins, as `workerConfigValues` reads it. Other environment names
 *           (`test`, a custom one) are not checked.
 * Runtime: isomorphic
 * Governing contract: ADR 0142 (decision 1: transports are drivers); ADR 0148 (decision 3: the broker port); ADR
 *                     0296 (runway's config layer); ADR 0541 (no memory store outside dev); STA-3846.
 */
import type { GenError } from "#core/types/gen-error.type";
import type { MemberIR } from "#core/types/member-ir.type";

/** The member's runway file, which the findings point at. */
const RUNWAY_FILE = "runway.yaml";

/** The environments that serve real traffic, where a lost event is refused (the same list as `isDeployedEnvironment`). */
const DEPLOYED: ReadonlySet<string> = new Set(["preview", "staging", "production"]);

/** The local environment, where a lost event is a warning. */
const DEV = "dev";

/** What each setting takes when the environment leaves it unset: the schema defaults of @stackra/outbox and @stackra/queue. */
const DEFAULTS = { publisher: "broker", broker: "memory" } as const;

/**
 * The value at `reference` (`<config key>.<field path>`) in one environment's config, or undefined when it sets none.
 *
 * @param byKey - the environment's config values, by config key.
 * @param reference - for example `queue.broker.driver`: the key `queue.broker` when present, else `queue`, then fields.
 */
function valueAt(byKey: Readonly<Record<string, unknown>>, reference: string): unknown {
  const parts = reference.split(".");
  for (let split = parts.length - 1; split >= 1; split -= 1) {
    const key = parts.slice(0, split).join(".");
    if (!(key in byKey)) continue;
    let current: unknown = byKey[key];
    for (const field of parts.slice(split)) {
      if (typeof current !== "object" || current === null || Array.isArray(current))
        return undefined;
      current = (current as Readonly<Record<string, unknown>>)[field];
    }
    // A key that does not set the field falls through to a shorter one (`queue.broker` unset, `queue.broker.driver`).
    if (current !== undefined) return current;
  }
  return undefined;
}

/**
 * The `outbox_broker_in_memory` refusals (deployed environments) and warnings (`dev`) of `ir`.
 *
 * @param ir - the member read by discovery.
 * @returns one finding per affected environment, sorted by environment name; none for a member that is not a service
 *          or does not declare @stackra/outbox.
 * @example
 * checkEventBroker(ir); // [{ code: "outbox_broker_in_memory", subject: "staging", ... }]
 */
export function checkEventBroker(ir: MemberIR): GenError[] {
  if (ir.layout !== "service") return [];
  const declares =
    (ir.packages ?? []).includes("@stackra/outbox") ||
    ir.dependencies.some((dependency) => dependency.package === "@stackra/outbox");
  if (!declares) return [];
  const findings: GenError[] = [];
  // oxlint-disable-next-line unicorn/no-array-sort -- sorts an array built here, which nothing else holds; toSorted is ES2023 and the base lib is ES2022
  for (const [environment, byKey] of Object.entries(ir.runwayConfig ?? {}).sort(([left], [right]) =>
    left.localeCompare(right),
  )) {
    const deployed = DEPLOYED.has(environment);
    if (!deployed && environment !== DEV) continue;
    const publisher = valueAt(byKey, "outbox.publisher") ?? DEFAULTS.publisher;
    const broker = valueAt(byKey, "queue.broker.driver") ?? DEFAULTS.broker;
    // `inbox` delivers in process on purpose; any real carrier (`topic`, `valkey`, `cloudflare_queues`) is fine.
    if (publisher !== "broker" || broker !== "memory") continue;
    findings.push({
      code: "outbox_broker_in_memory",
      file: RUNWAY_FILE,
      line: 0,
      column: 0,
      subject: environment,
      message:
        `in \`${environment}\`, \`outbox.publisher\` is \`broker\` and \`queue.broker.driver\` is \`memory\`` +
        " (its default when unset): the outbox relay hands each integration event to the in-process memory broker," +
        " which no inbox subscribes to, and deletes the row, so the event never arrives",
      fix:
        `set \`queue.broker.driver\` in \`environments.${environment}.defaults.service.config\` of the root ` +
        `${RUNWAY_FILE} (or the member's \`environments.${environment}.config\`): \`topic\` on the service runtime, ` +
        "`cloudflare_queues` on Cloudflare Workers, `valkey` on-prem; or set `outbox.publisher: inbox` for a single" +
        " process that only delivers to its own inbox",
      ...(deployed ? {} : { severity: "warning" as const }),
    });
  }
  return findings;
}
