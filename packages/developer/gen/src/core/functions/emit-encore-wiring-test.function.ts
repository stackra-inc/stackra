/**
 * Stackra file contract:
 * Purpose: `emitEncoreWiringTest`, a service's generated Encore wiring suite (`.stackra/tests/encore-wiring.test.ts`),
 *          run by `stackra test --tier wiring` inside the engine's test run, where the runtime, the app's metadata and a
 *          migrated test database are real. It checks the wiring only, never business logic (ADR 0182 decision 3): the
 *          folder is the Encore service of the member; the server app boots from the root module and the generated
 *          wiring; every generated endpoint (each adapter of `api.ts`, a CronJob's, the inbox) is exported; every
 *          generated `CronJob`, `Topic` and `Subscription` is constructed by the runtime; the service database answers
 *          with each of the member's model tables migrated; and every raw adapter `encoreAdapterTargets` lists answers
 *          its route through `answerCall`: a CORS preflight is 204, and an action or query that no anonymous caller may
 *          reach refuses a call with no credential, and one whose bearer token does not verify, before it runs (401
 *          `request_refused` from authentication, the same refusal as 401 or 403 from a request guard that runs first,
 *          ADR 0437's order, or 429 `rate_limited` from a rate-limiting guard).
 * Boundary: pure; reads `ir`, the manifest (through `encoreAdapterTargets`, the list `emitEncoreApi` writes from) and
 *           the Encore files gen wrote for it (`files`), whose `export const` lines it lists. Written only for a service
 *           that runs as a generated Encore app (no authored `src/main.ts`), declares `vitest` and
 *           `@stackra/vitest-config` (the suite imports Vitest, and its config the preset), and has its Encore service
 *           declaration among `files`. A raw route is answered on a loopback `node:http` server that hands the raw
 *           request to the exported handler, as the gateway does. In typed mode (STA-2934) an action or query is an
 *           `api<Input, Output>()` behind the app's own auth handler: the gateway answers its preflight and the auth
 *           handler its credential, neither of which the loopback reaches, so it is checked as an exported endpoint
 *           only, and the engine's compile checks its route and `auth`; its controllers stay raw and are probed. No call
 *           carries a valid credential and no anonymous action is run, so the suite changes no data.
 * Runtime: isomorphic
 * Governing contract: ADR 0182 (decision 3: the thin Encore test suite for the wiring); ADR 0091 (decision 2: the
 *                     generated Encore app); ADR 0237 (STA-2577 note: raw adapters; STA-2934 note: typed opt-in); ADR 0437
 *                     (the server-check order); ADR 0098 (the actor from the credential); ADR 0295 (generated output in
 *                     `.stackra/`); ADR 0296 (amendment 2026-11-26: the environment file loads first); STA-2838.
 */
import type { StackraManifest } from "@stackra/contracts";

import { ENCORE_WIRING_TEST } from "#core/constants/encore-wiring-test.constant";
import { encoreAdapterTargets } from "#core/functions/encore-adapter-targets.function";
import { encoreEndpointName } from "#core/functions/encore-endpoint-name.function";
import { encoreServiceFolder } from "#core/functions/encore-service-folder.function";
import { encoreSetupImports } from "#core/functions/encore-setup-imports.function";
import { generatedHeader } from "#core/functions/generated-header.function";
import type { GeneratedFile } from "#core/types/generated-file.type";
import type { MemberIR } from "#core/types/member-ir.type";

/** The Encore classes a generated file constructs, and the module each comes from. */
const ENCORE_CLASSES: Readonly<Record<string, string>> = {
  CronJob: "encore.dev/cron",
  Subscription: "encore.dev/pubsub",
  Topic: "encore.dev/pubsub",
};

/** An `export const <name> = new <Class>(` or `new <Class><...>(` line of a generated Encore file. */
const CONSTRUCTED = /^export const (\w+) = new (CronJob|Subscription|Topic)\b/gm;

/** An `export const <name> = api(`, `api<Input, Output>(` or `api.raw(` line of a generated Encore file. */
const ENDPOINT = /^export const (\w+) = api(?:\.raw|<[^>\n]+>)?\(/gm;

/** One raw route the suite probes on the loopback. */
interface Route {
  readonly handler: string;
  readonly label: string;
  readonly method: string;
  readonly probe: string;
  readonly guarded: boolean;
}

/** The probe path of a route: each `:param` and the wildcard filled with one segment. */
function probePath(route: string): string {
  return route.replaceAll(/\/:\w+/g, "/wiring").replace(/\/\*\w*$/, "/wiring");
}

/** The module specifier of a generated Encore file, relative to `.stackra/tests/`. */
function specifierOf(path: string): string {
  return `../../${path.replace(/\.ts$/, "")}`;
}

/**
 * The Encore wiring suite of a service, or undefined when the member is not a generated Encore app or cannot run it.
 *
 * @param ir - the member read by discovery.
 * @param manifest - the manifest built from `ir`.
 * @param files - the files gen wrote for the member so far, its Encore files among them.
 * @example
 * emitEncoreWiringTest(serviceIr, manifest, files)?.path; // ".stackra/tests/encore-wiring.test.ts"
 */
export function emitEncoreWiringTest(
  ir: MemberIR,
  manifest: StackraManifest,
  files: readonly GeneratedFile[],
): GeneratedFile | undefined {
  const folder = encoreServiceFolder(ir.member);
  const serviceFile = `${folder}/encore.service.ts`;
  if (
    ir.layout !== "service" ||
    ir.authoredMain === true ||
    !["vitest", "@stackra/vitest-config"].every((name) => (ir.packages ?? []).includes(name)) ||
    !files.some((file) => file.path === serviceFile)
  )
    return undefined;

  const encoreFiles = files
    .filter((file) => file.path.startsWith(`${folder}/`) && file.path.endsWith(".ts"))
    .filter((file) => file.path !== serviceFile)
    // oxlint-disable-next-line unicorn/no-array-sort -- sorts a copy made here; toSorted is ES2023 and the base lib is ES2022
    .sort((a, b) => a.path.localeCompare(b.path));
  const imports: string[] = [];
  const aliases = new Map<string, string>();
  const constructed: { name: string; type: string }[] = [];
  const handlers: string[] = [];
  const classes = new Set<string>();
  for (const file of encoreFiles) {
    const objects = [...file.content.matchAll(CONSTRUCTED)].map(([, name = "", type = ""]) => ({
      name,
      type,
    }));
    const endpoints = [...file.content.matchAll(ENDPOINT)].map(([, name = ""]) => name);
    if (objects.length === 0 && endpoints.length === 0 && !file.path.endsWith("/database.ts"))
      continue;
    const alias = `encore${aliases.size}`;
    aliases.set(file.path, alias);
    imports.push(`import * as ${alias} from ${JSON.stringify(specifierOf(file.path))};`);
    for (const { name, type } of objects) {
      constructed.push({ name: `${alias}.${name}`, type });
      classes.add(type);
    }
    for (const name of endpoints) handlers.push(`${alias}.${name}`);
  }

  // The raw adapters of api.ts, from the list `emitEncoreApi` writes them from, under the names it gives them. A typed
  // action or query is behind the gateway's CORS and the app's auth handler, which the loopback does not reach.
  const apiAlias = aliases.get(`${folder}/api.ts`);
  const typed = ir.encoreEndpoints?.mode === "typed";
  const targets = encoreAdapterTargets(ir, manifest);
  const routes: Route[] =
    apiAlias === undefined
      ? []
      : [
          ...(typed ? [] : targets.actions).map(({ entry, key, method, path }) => ({
            handler: `${apiAlias}.${encoreEndpointName({ key })}`,
            label: `${method} ${path}`,
            method,
            probe: probePath(path),
            guarded: entry["anonymous"] !== true,
          })),
          ...targets.controllers.map(({ name, path }) => ({
            handler: `${apiAlias}.${encoreEndpointName({ controller: name })}`,
            label: `${path} (${name})`,
            method: "GET",
            probe: probePath(path),
            guarded: false,
          })),
        ];
  const databaseAlias = aliases.get(`${folder}/database.ts`);
  const tables = (manifest.models ?? [])
    .map((model) => (model as { table?: unknown }).table)
    .filter((table): table is string => typeof table === "string");

  // The service's environment and database load first, as in every generated Encore file (`encoreSetupImports`), so
  // STACKRA_ENVIRONMENT is settled and the database URL provided before the server app is built; only the ones gen wrote.
  const setup = encoreSetupImports(ir)
    .map((line) => `${folder}/${line.replace(/^import "\.\/(.+)";$/, "$1")}.ts`)
    .filter((path) => files.some((file) => file.path === path));
  const byModule = new Map<string, string[]>();
  // oxlint-disable-next-line unicorn/no-array-sort -- sorts a copy made here; toSorted is ES2023 and the base lib is ES2022
  for (const type of [...classes].sort()) {
    const from = ENCORE_CLASSES[type] ?? "encore.dev";
    byModule.set(from, [...(byModule.get(from) ?? []), type]);
  }
  const lines = [
    generatedHeader({
      from: "the generated Encore app (stackra-encore/) and stackra.manifest.json",
      purpose: `the Encore wiring suite of ${ir.package}: the service, the boot, every endpoint, CronJob, topic and subscription, the migrated database and every raw route.`,
      boundary:
        "the wiring only (ADR 0182 decision 3), never business logic; runs inside the engine's test run " +
        "(`stackra test --tier wiring`); no call carries a valid credential, so no action runs and no data changes." +
        (typed
          ? " Typed actions and queries are checked as exported endpoints; the gateway and the auth handler answer them."
          : ""),
      runtime: "node",
    }),
    'import { createServer, type IncomingMessage, type ServerResponse } from "node:http";',
    'import type { AddressInfo } from "node:net";',
    "",
    'import { describe, expect, it } from "vitest";',
    ...[...byModule].map(
      ([from, names]) => `import { ${names.join(", ")} } from ${JSON.stringify(from)};`,
    ),
    'import { Service } from "encore.dev/service";',
    "",
    ...setup.map((path) => `import ${JSON.stringify(specifierOf(path))};`),
    'import { app } from "../entry/server";',
    `import service from ${JSON.stringify(specifierOf(serviceFile))};`,
    ...imports,
    "",
    "/** A raw Encore handler, as `api.raw()` declares it. */",
    "type RawHandler = (req: IncomingMessage, resp: ServerResponse) => unknown;",
    "",
    "/** Answers one request to `handler` on a loopback server, which hands it the raw request as the gateway does. */",
    "async function answer(",
    "  handler: RawHandler,",
    "  method: string,",
    "  path: string,",
    "  headers: Record<string, string> = {},",
    "): Promise<{ status: number; body: string }> {",
    "  const server = createServer((req, resp) => {",
    "    Promise.resolve(handler(req, resp)).catch((error: unknown) => {",
    "      // The runtime answers a handler that throws with 500; so does the probe, naming the error.",
    "      if (!resp.headersSent) resp.writeHead(500);",
    "      resp.end(error instanceof Error ? error.message : String(error));",
    "    });",
    "  });",
    '  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));',
    "  try {",
    "    const { port } = server.address() as AddressInfo;",
    "    const response = await fetch(`http://127.0.0.1:${port}${path}`, { method, headers });",
    "    return { status: response.status, body: await response.text() };",
    "  } finally {",
    "    server.closeAllConnections();",
    "    await new Promise((resolve) => server.close(resolve));",
    "  }",
    "}",
    "",
    "/**",
    " * The answers of a call refused before it runs, by status: authentication or a request guard (401 or 403, one",
    " * `request_refused` saying nothing about which check failed), or a rate-limiting request guard (429).",
    " */",
    'const REFUSED: Readonly<Record<number, string>> = { 401: "request_refused", 403: "request_refused", 429: "rate_limited" };',
    "",
    "/** Expects `answered` to refuse the call before it runs. */",
    "function expectRefused({ status, body }: { status: number; body: string }): void {",
    "  expect(Object.keys(REFUSED).map(Number), body).toContain(status);",
    "  expect(JSON.parse(body)).toMatchObject({ code: REFUSED[status] });",
    "}",
    "",
    "/** Each raw route of the app: its adapter, the request that probes it, and whether a call needs a credential. */",
    "const ROUTES: readonly {",
    "  handler: RawHandler;",
    "  label: string;",
    "  method: string;",
    "  probe: string;",
    "  guarded: boolean;",
    "}[] = [",
    ...routes.map(
      (route) =>
        `  { handler: ${route.handler}, label: ${JSON.stringify(route.label)}, method: ${JSON.stringify(route.method)}, probe: ${JSON.stringify(route.probe)}, guarded: ${route.guarded} },`,
    ),
    "];",
    "",
    "/** The raw routes no anonymous caller may reach. */",
    "const GUARDED = ROUTES.filter((route) => route.guarded);",
    "",
    "/** Every generated endpoint, by its export. */",
    "const ENDPOINTS: readonly [string, unknown][] = [",
    ...handlers.map(
      (handler) => `  [${JSON.stringify(handler.replace(/^encore\d+\./, ""))}, ${handler}],`,
    ),
    "];",
    "",
    "/** Every CronJob, topic and subscription the runtime constructs, with its class. */",
    "const RESOURCES: readonly [string, unknown, abstract new (...args: never[]) => unknown][] = [",
    ...constructed.map(
      ({ name, type }) =>
        `  [${JSON.stringify(name.replace(/^encore\d+\./, ""))}, ${name}, ${type}],`,
    ),
    "];",
    "",
    "/** The member's model tables, which the service database's migrations create. */",
    `const TABLES: readonly string[] = [${tables.map((table) => JSON.stringify(table)).join(", ")}];`,
    "",
    `describe("the Encore wiring of ${ir.package}", () => {`,
    `  it("declares the Encore service ${ir.member}", () => {`,
    "    expect(service).toBeInstanceOf(Service);",
    `    expect(service.name).toBe(${JSON.stringify(ir.member)});`,
    "  });",
    "",
    '  it("boots the server app from the root module and the generated wiring", async () => {',
    "    await expect(app.handlers.run(async (container) => container !== undefined)).resolves.toBe(true);",
    "  });",
    "",
    '  it.each(ENDPOINTS)("exports the endpoint %s", (_name, endpoint) => {',
    '    expect(typeof endpoint).toBe("function");',
    "  });",
    "",
    '  it.each(RESOURCES)("constructs %s", (_name, resource, type) => {',
    "    expect(resource).toBeInstanceOf(type);",
    "  });",
    "",
    '  it.each(ROUTES)("answers the preflight of $label", async ({ handler, probe }) => {',
    '    expect((await answer(handler, "OPTIONS", probe)).status).toBe(204);',
    "  });",
    "",
    '  it.each(GUARDED)("refuses $label without a credential", async ({ handler, method, probe }) => {',
    "    expectRefused(await answer(handler, method, probe));",
    "  });",
    "",
    '  it.each(GUARDED)("refuses $label with a bearer token that does not verify", async ({ handler, method, probe }) => {',
    '    expectRefused(await answer(handler, method, probe, { authorization: "Bearer wiring.not-a.token" }));',
    "  });",
    ...(databaseAlias === undefined
      ? []
      : [
          "",
          '  it("connects the service database with its migrations applied", async () => {',
          `    const database = ${databaseAlias}.database;`,
          "    expect(await database.queryRow`SELECT 1 AS ok`).toEqual({ ok: 1 });",
          "    for (const table of TABLES) {",
          "      const found = await database.queryRow<{ name: string | null }>`SELECT to_regclass(${table})::text AS name`;",
          "      expect(found?.name, table).not.toBeNull();",
          "    }",
          "  });",
        ]),
    "});",
    "",
  ];
  return { path: ENCORE_WIRING_TEST, content: lines.join("\n") };
}
