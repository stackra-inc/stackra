/**
 * Stackra file contract:
 * Purpose: `emitEncoreApi`, a service's Encore endpoints (`stackra-encore/<member>/api.ts`): one endpoint per own
 *          action or query whose manifest entry has an endpoint (that entry's method and path) and one per own
 *          controller (any method, its `path`, a trailing `/*` as Encore's `/*rest`). By default (raw mode) each is an
 *          `api.raw()`, `expose: true` and `auth: false` to Encore, calling `answerCall` of `./http`. That helper reads
 *          the body once under the cap, runs the request guards over its exact bytes, authenticates, then runs the call
 *          as `new ActionPipeline(container).execute(<class>, input, { actor, ...requestCallOptions(request), ...call })`
 *          (an action or query; `call` is an API key's credential, origin and sandbox, or the scope a signed-in caller
 *          resolved to, `servedCallOptions`, STA-3274) or `container.get(<class>)
 *          .handle(request)` (a controller). In typed mode (`defineService({ encore: { endpoints: { mode:
 *          EncoreEndpointMode.Typed } } })`, STA-2934) each action and query is instead `api<Input, Output>({ method,
 *          path, expose: true, auth })`, typed by wire types written into this file from the manifest's JSON Schemas
 *          (`encoreWireTypes`), `auth: true` unless it lists the anonymous actor, and answered by `answerTyped` of
 *          `./http`, which takes the actor from the app's own Encore auth handler and runs the same pipeline call,
 *          `call` included;
 *          controllers stay raw. A typed endpoint answers `<Output>Answer` (`NoContentAnswer` for no output), its
 *          output with a `cacheControl: Header<"Cache-Control">` field that `answerTyped` sets, so every answer carries
 *          ADR 0325 rule 22's `Cache-Control` (`private, no-store` for an authenticated one) as a real header. The endpoint is named by the camel-cased key and its version (`shop.order.cancel@1` is
 *          `shopOrderCancelV1`), a controller by its class name (`encoreEndpointName`, which the wiring suite shares). A hosted package's actions, queries and controllers get
 *          the same adapters, imported from the entry its manifest's `services` names, when the host imports its root
 *          module (the manifest names the module's file), as the wiring binds them (`encoreAdapterTargets`). A service
 *          that receives provider webhooks (`webhookIntegrations`) gets two raw adapters per Integration around the
 *          generated `InboundWebhooksController` (`#stackra/webhooks`), in either mode: `/webhooks/<module>/<name>` and
 *          `/webhooks/<module>/<name>/:connectionId`, any method, anonymous and `credentials: "ignore"` (the provider's
 *          `Authorization` is its signature, which the receiver verifies), named `webhooks<Module><Name>` and
 *          `webhooks<Module><Name>ByConnection`. Never one `/webhooks/*rest` per service: two services of one app that
 *          receive webhooks would claim the same Encore route. An action
 *          or query endpoint names its class to the helper as `action`, so `serveGuardedCall` knows whether a forwarded
 *          user token may travel a second hop through it (ADR 0209, amendment of 2026-11-07).
 *          The service that owns its app's probe routes (`ir.probes`, `probeOwnerOf`: a standalone service always;
 *          in a host app the first member or the one the root runway's `probes.service` names) also gets one `api.raw()` per probe
 *          path (`PROBE_PATHS`: `GET /healthz`, then `GET /readyz`), `expose: true` and `auth: false` in every mode,
 *          named `probeHealthz` and `probeReadyz` and answered by `answerProbe`, a helper written into this file that
 *          writes `app.probe("GET", path)`'s status and JSON body with `Cache-Control: no-store` (STA-3274). Such a
 *          service gets the file even with no endpoint of its own.
 * Boundary: pure; reads the manifest's actions and schemas and the member's classes. The actor comes only from the
 *           verified `Authorization` header (`CallAuthenticator`, raw) or the app's verified auth data (`getAuthData()`,
 *           typed), never from the body, a path parameter or another header. An entry may run without one only when
 *           its actors list `ActorKind.Anonymous` (`anonymous` in the manifest, STA-2025); a controller is reachable
 *           without a session, since it is raw (its own login or callback logic), and still goes through every guard.
 *           No adapter is written for an entry without an endpoint, or a hosted entry whose package has no authored
 *           root module or lists no class for it; a service with none gets no file. A raw hosted entry's query string is
 *           not coerced. Raw input is parsed by the helper (JSON body, or the query string for GET and DELETE, then the
 *           path parameters) and validated by the pipeline; typed input is parsed and checked by Encore against the
 *           wire types, then validated by the pipeline; a path parameter is always an input field (`buildManifest`
 *           refuses one that is not, `endpoint_param_unbound`). A typed endpoint and its wire types carry no comment
 *           before them: Encore reads one as API documentation, which `encore gen client` would print. A probe
 *           endpoint runs outside `answerCall`, `handlers.run` and the request guards: the runtime's `probe` decides
 *           the answer (200 `{"status":"up"}`, 503 `{"status":"draining"}` once a drain starts; 200 `{"status":"ready"}`
 *           or 503 `{"status":"not_ready"}`, from a cached, single-flight round of health checks), so a draining app
 *           still answers its liveness probe, and its body names no dependency (ADR 0184). Within a host app no other
 *           member writes a probe endpoint, since its members share one path space.
 * Runtime: isomorphic
 * Governing contract: ADR 0091 (decision 2) and 0124 (Encore is generated); ADR 0237 (STA-2577 note: the raw
 *                     adapters; STA-2934 note: the typed opt-in); ADR 0294 (decision 21: the derived endpoint); ADR 0098
 *                     (the actor from the credential); ADR 0295 (decision 8: the adapters reach the member through
 *                     `handlers`); STA-2025 (the anonymous opt-in); STA-2063; STA-2577; STA-2934; ADR 0091 (amendment of
 *                     2026-12-05: the probe routes, STA-3274); registry gap R-27 (owner decision 23: the health routes);
 *                     ADR 0308 (rules 15 and 16) and ADR 0224 as amended (the inbound webhook route, raw body); STA-1955.
 */
import type { StackraManifest } from "@stackra/contracts";
// the probe and inbound-webhook adapter names (main's STA-3274 and STA-1955 code); endpoints use encoreEndpointName
import { camelCase } from "@stackra/support";

import { ENCORE_APP_IMPORT } from "#core/constants/encore-app-import.constant";
import { PROBE_PATHS } from "#core/constants/probe-paths.constant";
import { encoreAdapterTargets } from "#core/functions/encore-adapter-targets.function";
import { encoreEndpointName } from "#core/functions/encore-endpoint-name.function";
import { encoreSchemasOf } from "#core/functions/encore-schemas-of.function";
import { encoreSetupImports } from "#core/functions/encore-setup-imports.function";
import { encoreServiceFolder } from "#core/functions/encore-service-folder.function";
import { encoreWireTypes } from "#core/functions/encore-wire-types.function";
import { generatedHeader } from "#core/functions/generated-header.function";
import { importLines } from "#core/functions/import-lines.function";
import { schemaKeyOf } from "#core/functions/schema-key-of.function";
import { shapeOfRef } from "#core/functions/shape-of-ref.function";
import { webhookIntegrations } from "#core/functions/webhook-integrations.function";
import type { ClassRef } from "#core/types/class-ref.type";
import type { GeneratedFile } from "#core/types/generated-file.type";
import type { MemberIR } from "#core/types/member-ir.type";

/** The local names this file always binds, which a member class or a wire type never takes. */
const RESERVED = [
  "ActionPipeline",
  "answerCall",
  "answerProbe",
  "answerTyped",
  "api",
  "app",
  "Header",
  "requestCallOptions",
  "ServerResponse",
];

/** The answer type of a typed endpoint with no output: the `Cache-Control` header alone. */
const NO_CONTENT_ANSWER = "NoContentAnswer";

/** The field of every typed answer that Encore sends as the `Cache-Control` header (ADR 0325 rule 22). */
const CACHE_CONTROL_FIELD = '  cacheControl: Header<"Cache-Control">;';

/**
 * The helper the probe endpoints answer through, written into the owning service's file: the server app's own probe
 * (`ServerApp.probe`) decides the status and the body; the helper only writes them, as JSON that is never cached.
 */
const PROBE_HELPER = [
  "/** Writes the server app's answer to a probe route: its status and its JSON body, never cached. */",
  "async function answerProbe(resp: ServerResponse, path: string): Promise<void> {",
  '  const answer = await app.probe("GET", path);',
  "  // `probe` answers both probe paths; undefined would mean a route it does not know.",
  "  if (answer === undefined) throw new Error(`no probe answers GET ${path}`);",
  '  resp.writeHead(answer.status, { "content-type": "application/json", "cache-control": "no-store" });',
  "  resp.end(JSON.stringify(answer.body));",
  "}",
];

/**
 * The Encore endpoints of a service, or undefined when it has no own action, query or controller with an endpoint,
 * receives no webhook and does not own the app's probe routes.
 *
 * @param ir - the member read by discovery.
 * @param manifest - the manifest built from `ir`, whose entries carry the derived endpoints.
 * @example
 * emitEncoreApi(ir, manifest)?.path; // "stackra-encore/shop/api.ts"
 */
export function emitEncoreApi(ir: MemberIR, manifest: StackraManifest): GeneratedFile | undefined {
  if (ir.layout !== "service") return undefined;
  const typed = ir.encoreEndpoints?.mode === "typed";
  const imports = new Map<string, Map<string, boolean>>();
  const local = new Map<string, string>();
  const taken = new Set(RESERVED);
  const use = (from: string, name: string, typeOnly: boolean): void => {
    const names = imports.get(from) ?? new Map<string, boolean>();
    names.set(name, typeOnly && names.get(name) !== false);
    imports.set(from, names);
  };
  /** The local name a class is printed by, importing it once; a clash gets an alias. */
  const ref = (target: ClassRef, typeOnly: boolean): string => {
    const key = `${target.from}#${target.name}`;
    let name = local.get(key);
    if (name === undefined) {
      name = target.name;
      for (let index = 2; taken.has(name); index += 1) name = `${target.name}${index}`;
      taken.add(name);
      local.set(key, name);
    }
    use(target.from, name === target.name ? name : `${target.name} as ${name}`, typeOnly);
    return name;
  };
  const targets = encoreAdapterTargets(ir, manifest);

  // Typed mode: the wire types every endpoint's input and output reach, named before any class takes a name.
  const wire = typed
    ? encoreWireTypes(
        encoreSchemasOf(ir, manifest),
        targets.actions.flatMap(({ entry }) =>
          [schemaKeyOf(entry["input"]), schemaKeyOf(entry["output"])].flatMap((key) =>
            key === undefined ? [] : [key],
          ),
        ),
        taken,
      )
    : undefined;
  for (const name of wire?.names.values() ?? []) taken.add(name);
  // Typed mode: the answer type of each output (`""` for none), its output plus the `Cache-Control` header field.
  const answers = new Map<string, string>();
  const answerOf = (output: string | undefined): string => {
    const known = answers.get(output ?? "");
    if (known !== undefined) return known;
    const base = output === undefined ? NO_CONTENT_ANSWER : `${output}Answer`;
    let name = base;
    for (let index = 2; taken.has(name); index += 1) name = `${base}${index}`;
    taken.add(name);
    answers.set(output ?? "", name);
    return name;
  };

  const body: string[] = [];
  for (const target of targets.actions) {
    const { entry, key, method, path } = target;
    const type = ref({ name: target.className, from: target.importPath }, false);
    const name = encoreEndpointName({ key });
    const anonymous = entry["anonymous"] === true;
    if (wire !== undefined) {
      const inputKey = schemaKeyOf(entry["input"]);
      const outputKey = schemaKeyOf(entry["output"]);
      const input = inputKey === undefined ? undefined : wire.names.get(inputKey);
      const output = answerOf(outputKey === undefined ? undefined : wire.names.get(outputKey));
      body.push(
        input === undefined
          ? `export const ${name} = api(`
          : `export const ${name} = api<${input}, ${output}>(`,
        `  { method: ${JSON.stringify(method)}, path: ${JSON.stringify(path)}, expose: true, auth: ${!anonymous} },`,
        `  // ${method} ${path}: ${key} through the action pipeline, as the auth handler's actor.`,
        input === undefined ? `  (): Promise<${output}> =>` : "  (input) =>",
        `    answerTyped<${output}>({`,
        `      anonymous: ${anonymous},`,
        `      action: ${type},`,
        input === undefined ? "      input: {}," : "      input,",
        "      execute: (container, input, actor, request, call) =>",
        `        new ActionPipeline(container).execute(${type}, input as never, { actor, ...requestCallOptions(request), ...call }),`,
        "    }),",
        ");",
        "",
      );
      continue;
    }
    // The input schema class types a GET or DELETE's query string; one the member does not declare coerces nothing.
    // shortcut: a hosted entry's input class is not known here, so its query string is not coerced; list the hosted
    // shapes' entries in the manifest when a hosted GET takes a number or a boolean.
    const shape =
      entry["input"] === undefined || target.hosted !== undefined
        ? undefined
        : shapeOfRef(ir, entry["input"]);
    const input =
      shape === undefined
        ? []
        : [`      input: ${ref({ name: shape.name, from: shape.importPath }, false)},`];
    body.push(
      `/** ${method} ${path}: ${key} through the action pipeline. */`,
      `export const ${name} = api.raw(`,
      `  { method: ${JSON.stringify(method)}, path: ${JSON.stringify(path)}, expose: true, auth: false },`,
      "  (req, resp) =>",
      "    answerCall(req, resp, {",
      `      path: ${JSON.stringify(path)},`,
      `      anonymous: ${anonymous},`,
      `      action: ${type},`,
      ...input,
      "      execute: (container, input, actor, request, call) =>",
      `        new ActionPipeline(container).execute(${type}, input as never, { actor, ...requestCallOptions(request), ...call }),`,
      "    }),",
      ");",
      "",
    );
  }
  for (const controller of targets.controllers) {
    const { path } = controller;
    const type = ref({ name: controller.name, from: controller.from }, false);
    // Encore names a wildcard segment: `/api/auth/*` is `/api/auth/*rest`.
    const route = path.endsWith("/*") ? `${path}rest` : path;
    body.push(
      `/** ${path}: ${controller.name}, a raw controller, behind the same guards. */`,
      `export const ${encoreEndpointName({ controller: controller.name })} = api.raw(`,
      `  { method: "*", path: ${JSON.stringify(route)}, expose: true, auth: false },`,
      "  (req, resp) =>",
      "    answerCall(req, resp, {",
      `      path: ${JSON.stringify(route)},`,
      "      anonymous: true,",
      "      raw: true,",
      `      execute: (container, _input, _actor, request) => container.get(${type}).handle(request),`,
      "    }),",
      ");",
      "",
    );
  }
  // The inbound webhook route (ADR 0308 rule 16): one endpoint per Integration path, with and without the connection
  // segment, so two services of one app never claim the same Encore route. The provider's `Authorization` header is its
  // own signature (Tamara's JWT), so the call reads no credential; the receiver verifies before anything is parsed.
  const integrations = webhookIntegrations(ir);
  if (integrations.length > 0) {
    const inbound = ref({ name: "InboundWebhooksController", from: "#stackra/webhooks" }, false);
    for (const { route, integration } of integrations) {
      const words = ["webhooks", ...route.split("/")].join(" ");
      for (const [path, name, who] of [
        [`/webhooks/${route}`, camelCase(words), "the platform account's"],
        [`/webhooks/${route}/:connectionId`, camelCase(`${words} by connection`), "a connection's"],
      ] as const)
        body.push(
          `/** ${path}: ${who} webhooks of ${integration.name}, received raw by InboundWebhooksController. */`,
          `export const ${name} = api.raw(`,
          `  { method: "*", path: ${JSON.stringify(path)}, expose: true, auth: false },`,
          "  (req, resp) =>",
          "    answerCall(req, resp, {",
          `      path: ${JSON.stringify(path)},`,
          "      anonymous: true,",
          "      raw: true,",
          '      credentials: "ignore",',
          `      execute: (container, _input, _actor, request) => container.get(${inbound}).handle(request),`,
          "    }),",
          ");",
          "",
        );
    }
  }
  // The app's probe routes, in the one service that owns them: raw and public in every mode, answered by the server
  // app's own probe outside `answerCall`, so a draining app still answers /healthz (503) and no guard can refuse it.
  if (ir.probes === true) {
    use("node:http", "ServerResponse", true);
    body.push(...PROBE_HELPER, "");
    for (const path of PROBE_PATHS)
      body.push(
        `/** GET ${path}: the app's health probe, answered by the server app (\`app.probe\`); this service owns the app's probe routes. */`,
        `export const ${camelCase(`probe ${path.slice(1)}`)} = api.raw(`,
        `  { method: "GET", path: ${JSON.stringify(path)}, expose: true, auth: false },`,
        `  (_req, resp) => answerProbe(resp, ${JSON.stringify(path)}),`,
        ");",
        "",
      );
  }
  if (body.length === 0) return undefined;

  if (body.some((line) => line.includes("new ActionPipeline("))) {
    use("@stackra/actions", "ActionPipeline", false);
    use("@stackra/actions", "requestCallOptions", false);
  }
  use("encore.dev/api", "api", false);
  if (answers.size > 0) use("encore.dev/api", "Header", true);
  const answerDeclarations = [...answers]
    // oxlint-disable-next-line unicorn/no-array-sort -- sorts the array spread here; toSorted is ES2023 and the base lib is ES2022
    .sort(([, left], [, right]) => (left < right ? -1 : 1))
    .map(([output, name]) =>
      [
        output === ""
          ? `export interface ${name} {`
          : `export interface ${name} extends ${output} {`,
        CACHE_CONTROL_FIELD,
        "}",
      ].join("\n"),
    );
  const helpers = [
    ...(body.some((line) => line.includes("answerCall(")) ? ["answerCall"] : []),
    ...(body.some((line) => line.includes("answerTyped<")) ? ["answerTyped"] : []),
  ];
  // The owner's header names its probe routes too; every other service's header stays as it was, byte for byte.
  const probes =
    ir.probes === true
      ? " The app's probe routes (GET /healthz, GET /readyz) are answered by app.probe."
      : "";
  const header = generatedHeader({
    from: "stackra.manifest.json (the own actions and queries with an endpoint)",
    purpose:
      (typed
        ? `the Encore endpoints of ${ir.package}: one typed api() per action and query, answered by answerTyped, ` +
          "and one api.raw() per controller, answered by answerCall."
        : `the Encore endpoints of ${ir.package}: one api.raw() per action, query and controller, all answered by answerCall.`) +
      probes,
    boundary: typed
      ? "each action and query is auth: true to Encore unless it lists the anonymous actor, so the app's own auth " +
        "handler verifies the caller and answerTyped maps its auth data to the actor; each answer carries its " +
        "Cache-Control as a header field (ADR 0325 r22); controllers are raw and authenticate in answerCall. " +
        "Never decided here."
      : "every endpoint is raw and auth: false to Encore; the guards, the authentication (CallAuthenticator) and the " +
        "anonymous actor, only where the call lists it, are decided in answerCall, never here.",
    runtime: "node",
  });
  return {
    path: `${encoreServiceFolder(ir.member)}/api.ts`,
    content: [
      header,
      ...encoreSetupImports(ir),
      ...importLines(imports),
      "",
      ENCORE_APP_IMPORT,
      // A probe owner with no endpoint of its own uses no helper of ./http.
      ...(helpers.length === 0 ? [] : [`import { ${helpers.join(", ")} } from "./http";`]),
      "",
      ...(wire === undefined || wire.declarations.length === 0
        ? []
        : wire.declarations.flatMap((declaration) => [declaration, ""])),
      ...answerDeclarations.flatMap((declaration) => [declaration, ""]),
      ...body,
    ]
      .join("\n")
      .replace(/\n+$/, "\n"),
  };
}
