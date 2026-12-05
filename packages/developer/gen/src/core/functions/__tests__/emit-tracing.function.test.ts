/**
 * Stackra file contract:
 * Purpose: unit tests of `emitTracing` and the server entry that uses it (A8): a service whose runway sets
 *          `config.logger.otlp.endpoint` in some environment gets `withTracing`, which binds the `Tracer` port to the
 *          driver `@stackra/logger`'s manifest lists for `otlp`, with its tokens, lazily imported, and a config override
 *          naming the service after its manifest member; the server entry hands `createApp` `withTracing(wiring)`. No
 *          host, URL or secret value is ever written; no file without the configuration, without the declared
 *          packages, for a package, or when the manifest lists no such driver; a service's own OTLP override is kept;
 *          the header names the logger's fallback endpoint variable when its manifest lists one.
 * Boundary: test only; runs on the IR fixtures with a hand-built logger manifest.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0184 (decision 1); ADR 0173; the loop 1 amendment of 2026-12-04
 *                     (ruling 7; A8, K, W2).
 */
import { describe, expect, it } from "@stackra/testing";

import { emitRuntimeEntries } from "#core/functions/emit-runtime-entries.function";
import { emitTracing } from "#core/functions/emit-tracing.function";
import type { MemberIR } from "#core/types/member-ir.type";
import { COMMERCE_IR } from "#core/__tests__/fixtures/commerce-ir.fixture";
import { LOYALTY_KIT_IR } from "#core/__tests__/fixtures/loyalty-kit-ir.fixture";

/** `@stackra/logger` as its committed manifest lists the tracer driver and the OTLP config. */
const LOGGER: MemberIR["dependencies"][number] = {
  package: "@stackra/logger",
  manifest: {
    member: "logger",
    kind: "package",
    modules: [{ key: "logger", class: "LoggerModule", exports: [], dependsOn: [] }],
    drivers: [
      {
        port: "Tracer",
        key: "contracts.Tracer",
        candidates: ["otlp"],
        classes: {
          otlp: {
            class: "OtlpTracerDriver",
            from: "@stackra/logger",
            deps: [
              { class: { name: "OtlpConfig", from: "@stackra/logger" } },
              { class: { name: "SecretStore", from: "@stackra/config/contracts" } },
            ],
          },
        },
      },
    ],
    config: [
      { key: "logger.logging", class: "LoggingConfig", from: "@stackra/logger" },
      { key: "logger.otlp", class: "OtlpConfig", from: "@stackra/logger" },
    ],
    env: [
      {
        name: "OTEL_EXPORTER_OTLP_ENDPOINT",
        kind: "public",
        type: "string",
        required: false,
        config: "logger.otlp",
        class: "OtlpConfig",
        field: "fallbackEndpoint",
      },
    ],
  } as unknown as MemberIR["dependencies"][number]["manifest"],
};

/** The commerce service with the packages the tracing file imports, and `runwayConfig`. */
function traced(runwayConfig: MemberIR["runwayConfig"]): MemberIR {
  return {
    ...COMMERCE_IR,
    packages: [
      ...(COMMERCE_IR.packages ?? []),
      "@stackra/config",
      "@stackra/container",
      "@stackra/contracts",
    ],
    dependencies: [...COMMERCE_IR.dependencies, LOGGER],
    ...(runwayConfig === undefined ? {} : { runwayConfig }),
  };
}

/** Runway asks for tracing in production and staging only; dev sets nothing. */
const ASKED: MemberIR["runwayConfig"] = {
  production: { "logger.otlp": { endpoint: "https://collector.production.example.test" } },
  staging: { "logger.otlp": { endpoint: "https://collector.staging.example.test" } },
  dev: { "actions.stores": { driver: "memory" } },
};

describe("emitTracing", () => {
  it("binds the Tracer port to the manifest's otlp driver, lazily, with its tokens", () => {
    const tracing = emitTracing(traced(ASKED)) ?? "";
    expect(tracing).toContain('import { SecretStore } from "@stackra/config/contracts";');
    expect(tracing).toContain('import type { Wiring } from "@stackra/container";');
    expect(tracing).toContain('import { Tracer } from "@stackra/contracts";');
    expect(tracing).toContain('import { OtlpConfig } from "@stackra/logger";');
    expect(tracing).toContain("export function withTracing<W extends Wiring>(wiring: W): W {");
    expect(tracing).toContain(
      [
        "    drivers: [",
        "      ...(wiring.drivers ?? []),",
        "      {",
        "        port: Tracer,",
        '        key: "contracts.Tracer",',
        '        candidates: { otlp: async () => (await import("@stackra/logger")).OtlpTracerDriver },',
        "        deps: { otlp: [OtlpConfig, SecretStore] },",
        "      },",
        "    ],",
      ].join("\n"),
    );
  });

  it("names the service after its manifest member through a config override placed first", () => {
    const tracing = emitTracing(traced(ASKED)) ?? "";
    expect(tracing).toContain(
      [
        "class TracingOtlpConfig extends OtlpConfig {",
        '  override serviceName = "commerce";',
        "}",
      ].join("\n"),
    );
    expect(tracing).toContain(
      '    config: [{ key: "logger.otlp", provide: OtlpConfig, override: TracingOtlpConfig }, ...(wiring.config ?? [])],',
    );
  });

  it("writes no host, URL or secret value: the collector stays runway's, per environment", () => {
    const tracing = emitTracing(traced(ASKED)) ?? "";
    expect(tracing).not.toMatch(/https?:\/\//);
    expect(tracing).not.toContain("example.test");
    expect(tracing).not.toMatch(/endpoint\s*[:=]/);
    // The environments runway points at a collector are named for the reader; dev, which sets none, is not.
    // The docblock wraps its lines; read it as one line.
    const prose = tracing.replaceAll(/\s*\n\s*\*\s*/g, " ");
    expect(prose).toContain("set in: production, staging;");
    expect(prose).toContain("self-hosted signoz collector");
  });

  it("names the logger's fallback variable from its manifest, and says nothing is sent without one", () => {
    // The committed logger lists OTEL_EXPORTER_OTLP_ENDPOINT as the endpoint's variable: named, never valued.
    const prose = (emitTracing(traced(ASKED)) ?? "").replaceAll(/\s*\n\s*\*\s*/g, " ");
    expect(prose).toContain(
      "an environment without one falls back to `OTEL_EXPORTER_OTLP_ENDPOINT`, and with neither sends nothing.",
    );
    // An older logger whose manifest lists no such row: the header promises no fallback.
    const manifest = { ...(LOGGER.manifest as object), env: [] };
    const older = traced(ASKED);
    const without = emitTracing({
      ...older,
      dependencies: [
        ...COMMERCE_IR.dependencies,
        { ...LOGGER, manifest: manifest as unknown as typeof LOGGER.manifest },
      ],
    });
    const olderProse = (without ?? "").replaceAll(/\s*\n\s*\*\s*/g, " ");
    expect(olderProse).toContain("an environment without one sends nothing.");
    expect(olderProse).not.toContain("OTEL_EXPORTER_OTLP_ENDPOINT");
  });

  it("keeps a service's own OTLP config override instead of writing one", () => {
    const own = traced(ASKED);
    const tracing =
      emitTracing({
        ...own,
        classes: [
          ...own.classes,
          {
            name: "OtlpConfig",
            kind: "config",
            module: "orders",
            file: "src/config/otlp.config.ts",
            importPath: "#config/otlp.config",
            options: {},
            deps: [],
            facets: [],
            methods: [],
            refusals: [],
            statics: {},
            traits: [],
            base: { name: "OtlpConfig", from: "@stackra/logger", own: false },
          },
        ],
      }) ?? "";
    expect(tracing).not.toContain("TracingOtlpConfig");
    expect(tracing).not.toContain("config: [");
    expect(tracing).toContain("port: Tracer,");
  });

  it("writes none unless the configuration asks for tracing and the packages are declared", () => {
    // No runway values, or none that names a collector (dev's default): off.
    expect(emitTracing(traced(undefined))).toBeUndefined();
    expect(
      emitTracing(traced({ dev: { "logger.otlp": { endpoint: "", traceSampleRatio: 1 } } })),
    ).toBeUndefined();
    // The file imports these packages, so a service that does not declare them gets none.
    expect(emitTracing({ ...traced(ASKED), packages: COMMERCE_IR.packages ?? [] })).toBeUndefined();
    expect(
      emitTracing({ ...traced(ASKED), dependencies: COMMERCE_IR.dependencies }),
    ).toBeUndefined();
    // A logger manifest without the tracer driver: nothing to bind.
    const bare = { ...LOGGER, manifest: { ...LOGGER.manifest, drivers: [] } };
    expect(
      emitTracing({ ...traced(ASKED), dependencies: [...COMMERCE_IR.dependencies, bare] }),
    ).toBeUndefined();
    expect(emitTracing({ ...LOYALTY_KIT_IR, runwayConfig: ASKED })).toBeUndefined();
  });
});

describe("the server entry with tracing (A8)", () => {
  it("hands createApp withTracing(wiring) when gen writes #stackra/tracing, and the bare wiring otherwise", () => {
    const [server] = emitRuntimeEntries(COMMERCE_IR, [
      ".stackra/gen/boot.ts",
      ".stackra/gen/tracing.ts",
    ]);
    expect(server?.content).toContain('import { withTracing } from "#stackra/tracing";');
    expect(server?.content).toContain(
      "export const app = await createApp(CommerceModule, { wiring: withTracing(wiring), boot });",
    );
    const [plain] = emitRuntimeEntries(COMMERCE_IR, [".stackra/gen/boot.ts"]);
    expect(plain?.content).not.toContain("withTracing");
    expect(plain?.content).toContain(
      "export const app = await createApp(CommerceModule, { wiring, boot });",
    );
  });
});
