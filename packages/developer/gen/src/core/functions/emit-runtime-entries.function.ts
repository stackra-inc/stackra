/**
 * Stackra file contract:
 * Purpose: `emitRuntimeEntries`, the runtime entries of a deployed member (`.stackra/entry/<runtime>.ts`): each loads
 *          the generated files its runtime needs (a server's registrations; a client's route table and blocks), then
 *          calls `createApp` from the `@stackra/app` subpath of its runtime in the form that subpath takes, and
 *          exports the result. A service gets `server`; an app gets `browser` (web, PWA, the desktop renderer) and
 *          `native` (iOS and Android). A service's server entry hands `createApp` its `#stackra/boot` when gen writes
 *          one, so the bus, inbox and relay connect at service start, and its `#stackra/runway-config` when gen writes
 *          one, so runway's `config` values of the running environment reach the configuration (STA-2798), and its
 *          wiring through `withTracing` of `#stackra/tracing` when gen writes one, so the `Tracer` port is bound to the
 *          OTLP driver the app's configuration asks for (A8), and the member keys its image bundles (`ir.bundle`) as
 *          `bundle`, so `createApp` refuses a `STACKRA_HOSTED_SERVICES` that names anything else (STA-3273); the seed entry hands `bootApp` the same runway values. The native entry of an app with web and native
 *          targets takes `nativeWiring`, whose follow-the-system ports default to the native drivers. A service with
 *          seeders and a boot also gets `seed`, which `stackra db seed` runs: it boots the container, connects the
 *          database over `directDatabaseUrl()` without the relay loop, hands `runSeedEntry` its seeders (key, module,
 *          profile and class) and the command's arguments, then disconnects (STA-1709); where boot seeds it passes `seed: false`, so
 *          the dev boot's own seeding never runs under the command (V7). It first registers every factory pair
 *          (`registerModelPartners`, own and the hosted packages') and lists the hosted packages' seeders, imported from
 *          each package's `./testing` entry, before the service's own; hosted packages in dependency order and own
 *          seeders in module order (STA-2061), printed by `seedListOf`, which the dev boot's `#stackra/seeders` shares.
 * Boundary: pure; no logic in an entry (boot order, signals and readiness belong to `createApp`). A package gets no
 *           runtime entry; a host imports its module. A worker's and the desktop main process's entries need their
 *           tool facts (the React Router server build, the crash page, the renderer and preload paths), which come
 *           with the Wrangler and electron-builder configs, so gen writes none for them yet.
 * Runtime: isomorphic
 * Governing contract: ADR 0295 (decisions 7 to 9: generated runtime entries, `createApp` per subpath, no service
 *                     factory); ADR 0127 2026-10-24 note (the runtime-target entries); ADR 0263 (boot runs on the ready
 *                     container); ADR 0260 (decision 4); ADR 0296 (decision 1: runway's values); STA-2798; the loop 1
 *                     amendment of 2026-12-04 (A7 and V7: seeds at boot in `dev`; A8: gen wires the tracing driver).
 */
import { clientRuntimes } from "#core/functions/client-runtimes.function";
import { generatedHeader } from "#core/functions/generated-header.function";
import { importLines } from "#core/functions/import-lines.function";
import { rootModuleOf } from "#core/functions/root-module-of.function";
import { seedListOf } from "#core/functions/seed-list-of.function";
import { seedsAtBoot } from "#core/functions/seeds-at-boot.function";
import type { GeneratedFile } from "#core/types/generated-file.type";
import type { MemberIR } from "#core/types/member-ir.type";

/** What each runtime's `createApp` returns (ADR 0295 decision 8). */
const RETURNS: Readonly<Record<string, string>> = {
  server: "`ServerApp`: `key`, `ready()`, `drain()`, `close()` and the generated `handlers`.",
  browser: "`BrowserApp`: `mount(root)`, `hydrate()` and the `router`.",
  native: "`NativeApp`: the `Root` component.",
};

/**
 * The runtime entries of `ir`.
 *
 * @param ir - the member read by discovery.
 * @param generated - the paths this run writes, so an entry loads only the generated files that exist.
 * @example
 * emitRuntimeEntries(serviceIr)[0]?.path; // ".stackra/entry/server.ts"
 */
export function emitRuntimeEntries(
  ir: MemberIR,
  generated: readonly string[] = [],
): GeneratedFile[] {
  const root = rootModuleOf(ir);
  if (root === undefined) return [];
  const runtimes = ir.layout === "service" ? ["server"] : clientRuntimes(ir);
  const seed = ir.layout === "service" ? seedEntry(ir, generated) : undefined;
  return [
    ...runtimes.map((runtime) => {
      const loads = (
        runtime === "server" ? ["registrations"] : [`routes/${runtime}`, `blocks/${runtime}`]
      )
        .filter((name) => generated.includes(`.stackra/gen/${name}.ts`))
        .map((name) => `import "#stackra/${name}";`);
      const boots = runtime === "server" && generated.includes(".stackra/gen/boot.ts");
      // Runway's config values per environment, which bootApp applies for the running one (STA-2798).
      const runway = runtime === "server" && generated.includes(".stackra/gen/runway-config.ts");
      // The OTLP tracer the app's configuration asks for, bound over the generated wiring (A8).
      const tracing = runtime === "server" && generated.includes(".stackra/gen/tracing.ts");
      const wired = tracing ? "wiring: withTracing(wiring)" : "wiring";
      // The members the engine bundles into the image, checked against STACKRA_HOSTED_SERVICES before boot (STA-3273).
      const bundle =
        runtime === "server" && ir.bundle !== undefined && ir.bundle.length > 0
          ? `, bundle: ${JSON.stringify(ir.bundle)}`
          : "";
      const call =
        runtime === "browser"
          ? "await createApp(wiring)"
          : runtime === "native"
            ? `createApp(${root.name}, { wiring })`
            : `await createApp(${root.name}, { ${wired}${boots ? ", boot" : ""}${runway ? ", runway: runwayConfig" : ""}${bundle} })`;
      const header = generatedHeader({
        from: `stackra.config.ts, the root module and #stackra/wiring`,
        purpose: `the ${runtime} runtime entry of ${ir.package}: builds the app from the root module and the generated wiring.`,
        boundary:
          "no logic; `createApp` owns boot order, signals, readiness and shutdown. Top-level await: a boot error fails the " +
          "process.",
        runtime: runtime === "server" ? "node" : "isomorphic",
      });
      return {
        path: `.stackra/entry/${runtime}.ts`,
        content: [
          header,
          ...loads,
          ...(boots ? ['import { boot } from "#stackra/boot";'] : []),
          ...(runway ? ['import { runwayConfig } from "#stackra/runway-config";'] : []),
          ...(tracing ? ['import { withTracing } from "#stackra/tracing";'] : []),
          `import { createApp } from "@stackra/app/${runtime}";`,
          ...(runtime === "browser" ? [] : [`import { ${root.name} } from "${root.from}";`]),
          // A web-and-native app's shared wiring takes memory; its native entry takes the native drivers.
          runtime === "native" && runtimes.length > 1
            ? 'import { nativeWiring as wiring } from "#stackra/wiring";'
            : 'import { wiring } from "#stackra/wiring";',
          "",
          `/** ${RETURNS[runtime] ?? "The app of this runtime."} */`,
          `export const app = ${call};`,
          "",
        ].join("\n"),
      };
    }),
    ...(seed === undefined ? [] : [seed]),
  ];
}

/** The seed entry of a service with seeders and a boot, or undefined (STA-1709). */
function seedEntry(ir: MemberIR, generated: readonly string[]): GeneratedFile | undefined {
  const root = rootModuleOf(ir);
  // The seeders and factory pairs, printed by the helper the dev boot's seed list shares (V7).
  const { imports, pairLines, rows } = seedListOf(ir, [
    "bootApp",
    "Database",
    "directDatabaseUrl",
    "runSeedEntry",
    "registerModelPartners",
    "boot",
    "runwayConfig",
    "wiring",
    ...(root === undefined ? [] : [root.name]),
  ]);
  if (root === undefined || rows.length === 0 || !generated.includes(".stackra/gen/boot.ts"))
    return undefined;
  const runway = generated.includes(".stackra/gen/runway-config.ts");
  // `Database` comes from @stackra/database already; a token from there joins that import.
  const database = [
    "Database",
    ...(pairLines.length > 0 ? ["registerModelPartners"] : []),
    ...(imports.get("@stackra/database")?.keys() ?? []),
  ];
  imports.delete("@stackra/database");
  const header = generatedHeader({
    from: "stackra.config.ts, the root module, #stackra/wiring, the seeders and factories under src/ and the hosted packages' manifests",
    purpose: `the seed entry of ${ir.package}: boots the container, registers the factory pairs and runs the seeders \`stackra db seed\` asks for.`,
    boundary:
      "run by `stackra db seed` from the member's build; connects over the direct database url, starts no relay loop, " +
      "and disconnects when the seeders end. The exit code is the run's.",
    runtime: "node",
  });
  return {
    path: ".stackra/entry/seed.ts",
    content: [
      header,
      ...(generated.includes(".stackra/gen/registrations.ts")
        ? ['import "#stackra/registrations";']
        : []),
      'import { bootApp } from "@stackra/app";',
      `import { ${database.join(", ")} } from "@stackra/database";`,
      'import { directDatabaseUrl, runSeedEntry } from "@stackra/database/node";',
      'import { boot } from "#stackra/boot";',
      ...(runway ? ['import { runwayConfig } from "#stackra/runway-config";'] : []),
      'import { wiring } from "#stackra/wiring";',
      `import { ${root.name} } from "${root.from}";`,
      ...importLines(imports),
      "",
      ...(pairLines.length > 0
        ? ["registerModelPartners([", ...pairLines.map((line) => `  ${line}`), "]);", ""]
        : []),
      // `stackra db seed --env <name>` sets STACKRA_ENVIRONMENT; runway's values of it select the stores (STA-2798).
      `const { container } = await bootApp(wiring, { roots: [${root.name}], env: process.env${runway ? ", runway: runwayConfig" : ""} });`,
      "const shutdown = new AbortController();",
      // `seed: false` where boot seeds under `stackra dev`: the seeders this command asks for run below, never boot's
      // own dev seeding (V7).
      `await boot(container, { signal: shutdown.signal, url: directDatabaseUrl(), relay: false${seedsAtBoot(ir) ? ", seed: false" : ""} });`,
      "try {",
      "  process.exitCode = await runSeedEntry({",
      "    container,",
      `    member: ${JSON.stringify(ir.member)},`,
      "    seeders: [",
      ...rows.map((row) => `      ${row}`),
      "    ],",
      "    argv: process.argv.slice(2),",
      "  });",
      "} finally {",
      "  shutdown.abort();",
      "  await Database.current().close();",
      "  await container.close();",
      "}",
      "",
    ].join("\n"),
  };
}
