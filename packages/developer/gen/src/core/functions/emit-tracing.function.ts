/**
 * Stackra file contract:
 * Purpose: `emitTracing`, a service's `#stackra/tracing` (`.stackra/gen/tracing.ts`, A8): `withTracing(wiring)`, which
 *          the server entry hands `createApp` in place of the bare wiring, so the `Tracer` port is bound to the OTLP
 *          driver and `createApp` runs each call inside `Tracer.continueTrace` (ADR 0184 decision 1). It adds the
 *          driver table (the class, its lazy import and its constructor tokens, read from `@stackra/logger`'s manifest)
 *          and, unless the service overrides the OTLP config itself, a config row whose generated override sets
 *          `serviceName` to the member's name from its manifest (the `service.name` resource attribute of every span).
 * Boundary: pure. Written only when the app's configuration asks for tracing: a service that declares
 *           `@stackra/logger` (and the `@stackra/config`, `@stackra/container` and `@stackra/contracts` the file
 *           imports) and whose runway sets `config.logger.otlp.endpoint` in at least one environment. The endpoint,
 *           the sample ratio and any other value stay runway's, per environment, applied by `bootApp`; in an
 *           environment whose runway sets no endpoint (`dev`, unless its runway sets one) the logger falls back to the
 *           variable its manifest's `env` row names for `fallbackEndpoint` (`OTEL_EXPORTER_OTLP_ENDPOINT`, ignored
 *           when not a URL), and with neither sends nothing, since the exporter queues nothing without one; the header
 *           says which, naming the variable only.
 *           No host, URL or secret value is written: the collector's headers are a secret by name
 *           (`OtlpConfig.headersSecret`). The default collector is the self-hosted one Runway provisions (ruling 7),
 *           named in a comment, never addressed.
 * Runtime: isomorphic
 * Governing contract: ADR 0184 (decision 1: OTLP everywhere); ADR 0173 (secrets by name); ADR 0296 (decision 1:
 *                     runway's values); the loop 1 amendment of 2026-12-04 (ruling 7; A8: gen wires the OTLP driver,
 *                     K and W2 of the 4 Dec questionnaire).
 */
import { TRACING_DEFAULTS } from "#core/constants/tracing-defaults.constant";
import { generatedHeader } from "#core/functions/generated-header.function";
import { importLines } from "#core/functions/import-lines.function";
import type { ClassRef } from "#core/types/class-ref.type";
import type { MemberIR } from "#core/types/member-ir.type";

/** A manifest driver row, read loosely: its class, entry and constructor tokens. */
interface DriverClass {
  readonly class?: unknown;
  readonly from?: unknown;
  readonly deps?: readonly {
    readonly class?: { readonly name?: unknown; readonly from?: unknown };
  }[];
}

/** The packages `#stackra/tracing` imports, each of which the service must declare (`generated_dependency_missing`). */
const IMPORTED = ["@stackra/config", "@stackra/container", "@stackra/contracts"] as const;

/** The environments whose runway values name a collector for `key`, sorted. */
function tracedEnvironments(ir: MemberIR, key: string): string[] {
  return (
    Object.entries(ir.runwayConfig ?? {})
      .filter(([, values]) => {
        const endpoint = values[key]?.["endpoint"];
        return typeof endpoint === "string" && endpoint !== "";
      })
      .map(([environment]) => environment)
      // oxlint-disable-next-line unicorn/no-array-sort -- sorts an array built here, which nothing else holds; toSorted is ES2023 and the base lib is ES2022
      .sort()
  );
}

/**
 * The tracing file of a service, or undefined when its configuration does not ask for tracing.
 *
 * @param ir - the member read by discovery.
 * @example
 * emitTracing(serviceIr); // '...export function withTracing<W extends Wiring>(wiring: W): W {...'
 */
export function emitTracing(ir: MemberIR): string | undefined {
  if (ir.layout !== "service") return undefined;
  const declared = (name: string): boolean =>
    (ir.packages ?? []).includes(name) ||
    ir.dependencies.some((dependency) => dependency.package === name);
  if (![TRACING_DEFAULTS.provider, ...IMPORTED].every(declared)) return undefined;
  const manifest = ir.dependencies.find(
    (dependency) => dependency.package === TRACING_DEFAULTS.provider,
  )?.manifest;
  // The port's driver table and the config its driver takes, as the logger's manifest records them.
  const table = (manifest?.drivers ?? []).find(
    (driver) => (driver as { port?: unknown }).port === TRACING_DEFAULTS.port.name,
  ) as { readonly key?: unknown; readonly classes?: Record<string, DriverClass> } | undefined;
  const driver = table?.classes?.[TRACING_DEFAULTS.driver];
  if (typeof driver?.class !== "string" || typeof driver.from !== "string") return undefined;
  const deps: ClassRef[] = (driver.deps ?? []).flatMap((dep) =>
    typeof dep.class?.name === "string" && typeof dep.class.from === "string"
      ? [{ name: dep.class.name, from: dep.class.from }]
      : [],
  );
  // The config row of the driver's config class (`logger.otlp`), whose runway values hold the endpoint.
  const config = (
    (manifest?.["config"] ?? []) as readonly { key?: unknown; class?: unknown; from?: unknown }[]
  ).find((row) => deps.some((dep) => dep.name === row.class && dep.from === row.from));
  if (
    typeof config?.key !== "string" ||
    typeof config.class !== "string" ||
    typeof config.from !== "string"
  )
    return undefined;
  const environments = tracedEnvironments(ir, config.key);
  if (environments.length === 0) return undefined;
  // The variable the logger falls back to where runway sets no endpoint, as its manifest's `env` row names it
  // (`fallbackEndpoint`, read from `OTEL_EXPORTER_OTLP_ENDPOINT`); an older logger lists none, and then an
  // environment without runway's endpoint sends nothing.
  const fallback = (
    (manifest?.["env"] ?? []) as readonly { name?: unknown; config?: unknown; field?: unknown }[]
  ).find((row) => row.config === config.key && row.field === "fallbackEndpoint")?.name;
  const without =
    typeof fallback === "string"
      ? `an environment without one falls back to \`${fallback}\`, and with neither sends nothing`
      : "an environment without one sends nothing";
  const configClass: ClassRef = { name: config.class, from: config.from };
  // A service that overrides the config itself names its own service; its override row is already in the wiring.
  const overridden = ir.classes.some(
    (candidate) =>
      candidate.kind === "config" &&
      candidate.base !== undefined &&
      !candidate.base.own &&
      candidate.base.name === configClass.name &&
      candidate.base.from === configClass.from,
  );
  const imports = new Map<string, Map<string, boolean>>();
  const use = (target: ClassRef, typeOnly = false): string => {
    imports.set(
      target.from,
      (imports.get(target.from) ?? new Map<string, boolean>()).set(target.name, typeOnly),
    );
    return target.name;
  };
  use({ name: "Wiring", from: "@stackra/container" }, true);
  const port = use(TRACING_DEFAULTS.port);
  const tokens = deps.map((dep) => use(dep));
  const configName = use(configClass);
  const override = `Tracing${configClass.name}`;
  const header = generatedHeader({
    from: `the runway config of each environment and ${TRACING_DEFAULTS.provider}'s manifest`,
    purpose: `the tracing of ${ir.package}: binds the ${port} port to the ${TRACING_DEFAULTS.driver} driver over the generated wiring.`,
    boundary:
      `the collector is runway's \`config.${config.key}.endpoint\` of the running environment (set in: ` +
      `${environments.join(", ")}; the default backend is the self-hosted ${TRACING_DEFAULTS.collector} collector ` +
      `Runway provisions); ${without}. Names only, never a host or a secret value.`,
    runtime: "isomorphic",
  });
  return [
    header,
    ...importLines(imports),
    "",
    ...(overridden
      ? []
      : [
          "/** `service.name` of every span: the member's name from its manifest, unless runway's values set another. */",
          `class ${override} extends ${configName} {`,
          `  override serviceName = ${JSON.stringify(ir.member)};`,
          "}",
          "",
        ]),
    `/** \`wiring\` with the ${port} port bound to the ${TRACING_DEFAULTS.driver} driver, which \`createApp\` runs each call in. */`,
    "export function withTracing<W extends Wiring>(wiring: W): W {",
    "  return {",
    "    ...wiring,",
    ...(overridden
      ? []
      : [
          "    // First: bootApp builds a config class from its first row, so this override names the service.",
          `    config: [{ key: ${JSON.stringify(config.key)}, provide: ${configName}, override: ${override} }, ...(wiring.config ?? [])],`,
        ]),
    "    drivers: [",
    "      ...(wiring.drivers ?? []),",
    "      {",
    `        port: ${port},`,
    ...(typeof table?.key === "string" ? [`        key: ${JSON.stringify(table.key)},`] : []),
    // A lazy import, as the wiring's own candidates are, so the driver loads only when the port is resolved.
    `        candidates: { ${TRACING_DEFAULTS.driver}: async () => (await import(${JSON.stringify(driver.from)})).${driver.class} },`,
    `        deps: { ${TRACING_DEFAULTS.driver}: [${tokens.join(", ")}] },`,
    "      },",
    "    ],",
    "  };",
    "}",
    "",
  ].join("\n");
}
