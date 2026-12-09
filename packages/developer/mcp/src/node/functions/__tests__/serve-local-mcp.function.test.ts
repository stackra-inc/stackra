/**
 * Stackra file contract:
 * Purpose: unit tests of `serveLocalMcp`: the handshake answers the client's protocol revision; `tools/list` holds the
 *          built-in tool commands in order with their MCP hints, then the seven `design_*` tools read-only, then the
 *          engine's tools as `runtime_<name>` across every `tools/list` page (no alias for the old prefix); `manifest`,
 *          `app_info` and `routes` read the repository, and a section, kind or member a tool does not have is refused
 *          naming the ones there are; `new`, `gen`, `validate`, `check`, `verify`, `test`, `typecheck` and `lint` run
 *          through the given CLI runner (the CLI's gates), in a member's folder when named; every command tool answers
 *          `{ ok, diagnostics, data?, error? }`: each finding (a failed test, a type error, a lint finding, a gen
 *          refusal, a check finding) one `Diagnostic` with its phase, code, file from the repository root and line, a
 *          listed code linked through `stackra explain`, and the full log at `.stackra/logs/last-<tool>.log`; with the
 *          CLI's `newKinds`, `new` lists and takes exactly those kinds (`app:console` included) and refuses any other
 *          before it runs (STA-3659); a bad input is a tool error and nothing runs; a writing tool is refused on a
 *          deployed target, as one `deployed_target` diagnostic, while a read-only one still answers; an engine tool
 *          call is forwarded under the engine's own name; every tool listed answers a call (none is an unknown tool);
 *          the server resolves when the client disconnects, or when its abort signal fires (a SIGTERM must not leave it
 *          reading standard input), closing the engine tools proxy too; a client that pipes its requests and ends its
 *          input (`printf … | stackra mcp`) still gets the `tools/list` answer, the engine's tools included, before the
 *          server resolves (STA-3462, R17), and an abort during that drain still stops it at once; a host tool
 *          replaces the built-in of its name; resources (`stackra://guidelines`, the manifests, the rules and skills)
 *          and prompts (`add-feature`, `fix-gen-drift`, `explain-refusal`) answer over the protocol, with the MCP error
 *          codes for an unknown URI, prompt or argument (STA-2919); the skill set is loaded on the first resource or
 *          prompt request only, once, and a failed load answers -32603 and is retried by the next request; no text the
 *          server serves (tool names and descriptions, every resource, every prompt) names the engine (owner ruling of
 *          2026-12-04); the engine's `query_database` is described as running with no tenant and points to `db_query`
 *          (STA-2906); the seven `design_*` tools answer from the given design sources in the kit's own shapes (a
 *          missing source is a failed result, not a protocol error), give way to a host tool of the same name, and are
 *          not served with `design: null` (STA-3660).
 * Boundary: test only; in-memory streams, a fake runner, fake engine tools peers, in-memory design sources and a
 *           throwaway repository in the OS temp directory. `loadSkillSet` is wrapped in a spy that runs the real
 *           loader unless a test overrides it
 *           once.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0282 (decision 5 and enforcement); R-29; STA-2873; STA-2886;
 *                     STA-2919.
 */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { PassThrough } from "node:stream";

import { AgentDocumentInvalidError, type AgentDocument } from "@stackra/skills";
import { loadSkillSet } from "@stackra/skills/node";
import { afterEach, beforeEach, describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { MCP_PROTOCOL_VERSIONS } from "#node/constants/mcp-protocol-versions.constant";
import { DESIGN_FIXTURES } from "#node/design/functions/__tests__/design-sources.fixture";
import { DesignSourceError } from "#node/design/errors/design-source.error";
import type { DesignSources } from "#node/design/types/design-sources.type";
import { connectMcp } from "#node/functions/connect-mcp.function";
import { serveLocalMcp } from "#node/functions/serve-local-mcp.function";
import type { LocalTool } from "#node/types/local-tool.type";
import type { McpPeer } from "#node/types/mcp-peer.type";
import type { StackraRunner } from "#node/types/stackra-runner.type";

/** The in-memory design sources the design tool tests serve from (the fixture exports them in one object). */
const { fakeSources } = DESIGN_FIXTURES;

// The real loader behind a spy, so a test can count its calls or make one call fail.
vi.mock("@stackra/skills/node", async (importOriginal) => {
  const actual = await importOriginal<{ loadSkillSet: typeof loadSkillSet }>();
  return { ...actual, loadSkillSet: vi.fn(actual.loadSkillSet) };
});

let root: string;

/** Writes `value` as JSON at `path` under the root. */
function writeJson(path: string, value: unknown): void {
  mkdirSync(join(root, path, ".."), { recursive: true });
  writeFileSync(join(root, path), JSON.stringify(value));
}

beforeEach(() => {
  vi.mocked(loadSkillSet).mockClear();
  root = mkdtempSync(join(tmpdir(), "stackra-mcp-"));
  writeJson("package.json", { name: "acme", version: "0.1.0", packageManager: "pnpm@12.16.1" });
  writeJson("services/commerce/package.json", { name: "@acme/service-commerce" });
  writeJson("services/commerce/stackra.manifest.json", {
    member: "commerce",
    package: "@acme/service-commerce",
    version: "1",
    actions: [
      {
        key: "orders.order.cancel@1",
        kind: "action",
        permission: "orders.order.cancel",
        risk: "L2",
        endpoint: { method: "POST", path: "/orders/cancel" },
      },
      { key: "orders.order.list@1", kind: "query", endpoint: { method: "GET", path: "/orders" } },
      { key: "orders.order.purge@1", kind: "action" },
    ],
    events: [],
  });
  writeJson("apps/web/package.json", { name: "@acme/web" });
  writeJson("apps/web/stackra.manifest.json", {
    member: "web",
    package: "@acme/web",
    version: "1",
    kind: "app",
    routes: [{ key: "orders", class: "OrdersRoute", file: "src/routes/orders.route.ts" }],
  });
  writeJson("packages/data/search/package.json", { name: "@acme/search" });
});

afterEach(() => {
  rmSync(root, { recursive: true, force: true });
});

/** The agent documents the resources and prompts serve in these tests. */
const SKILLS: readonly AgentDocument[] = [
  {
    kind: "rule",
    name: "naming",
    title: "Naming",
    description: "How to name things.",
    always: true,
    globs: [],
    body: "# Naming\n\nUse whole words.\n",
    source: "rules/naming.md",
  },
  {
    kind: "skill",
    name: "backend-errors",
    description: "Raise errors the Stackra way.",
    body: "# Errors\n\nRefusal codes are snake_case.\n",
    source: "skills/backend-errors/SKILL.md",
  },
];

/** A started server with a client peer; `skills` `null` keeps the default skill set, absent serves `SKILLS`. */
function start(
  run: StackraRunner,
  options: {
    readonly encore?: McpPeer | null;
    readonly tools?: readonly LocalTool[];
    readonly env?: Record<string, string>;
    readonly skills?: readonly AgentDocument[] | null;
    readonly design?: DesignSources | null;
    readonly newKinds?: readonly string[];
    readonly signal?: AbortSignal;
  } = {},
) {
  const toServer = new PassThrough();
  const toClient = new PassThrough();
  const served = serveLocalMcp({
    version: "1.2.3",
    root,
    input: toServer,
    output: toClient,
    run,
    encore: options.encore ?? null,
    tools: options.tools ?? [],
    // A local server unless the test says otherwise; `{}` is a server with no environment.
    env: options.env ?? { STACKRA_ENVIRONMENT: "dev" },
    ...(options.skills === null ? {} : { skills: options.skills ?? SKILLS }),
    // In-memory design sources unless the test says otherwise, so no design tool reads the disk.
    design: options.design === undefined ? fakeSources(root) : options.design,
    ...(options.newKinds === undefined ? {} : { newKinds: options.newKinds }),
    ...(options.signal === undefined ? {} : { signal: options.signal }),
  });
  const client = connectMcp(toClient, toServer);
  return { client, served, disconnect: () => toServer.end() };
}

/**
 * A fake engine tools server: one tool, `call_endpoint`, whose call answers its own request as JSON. `handle` is the
 * spy behind it, to see what reached the engine.
 */
function fakeEngineTools() {
  const handle = vi.fn(async (method: string, params: unknown) =>
    method === "tools/list"
      ? {
          tools: [
            {
              name: "call_endpoint",
              description: "Call an endpoint",
              inputSchema: { type: "object" },
            },
          ],
        }
      : { content: [{ type: "text", text: JSON.stringify(params) }] },
  );
  const toEngine = new PassThrough();
  const fromEngine = new PassThrough();
  connectMcp(toEngine, fromEngine, handle);
  return { peer: connectMcp(fromEngine, toEngine), handle };
}

/** A tool call's result. */
type Called = {
  readonly isError: boolean;
  readonly structuredContent: {
    readonly ok: boolean;
    readonly diagnostics: readonly Record<string, unknown>[];
    readonly data?: Record<string, unknown> & readonly unknown[];
    readonly error?: { readonly code?: string; readonly message: string; readonly fix?: string };
  };
};

/** The reference entry `stackra explain shape_number_kind` links. */
const SHAPES_DOCS = "https://docs.stackra.figentra.com/customers/error-codes#shapes-and-fields";

/** What `stackra explain <code> --json` answers: the shapes entry for `shape_number_kind`, else an unknown code. */
const explained = (code: string | undefined) =>
  code === "shape_number_kind"
    ? { exitCode: 0, output: `${JSON.stringify({ ok: true, data: { docs: SHAPES_DOCS } })}\n` }
    : {
        exitCode: 2,
        output: '{"ok":false,"error":{"code":"usage","message":"unknown error code"}}\n',
      };

/** The runner calls other than the `explain` lookups. */
const commandCalls = (run: ReturnType<typeof vi.fn<StackraRunner>>) =>
  run.mock.calls.filter(([args]) => args[0] !== "explain");

/** Calls `name` with `args`. */
const call = async (client: McpPeer, name: string, args: unknown = {}): Promise<Called> =>
  (await client.request("tools/call", { name, arguments: args })) as Called;

/** The text of a tool result. */
const textOf = (result: unknown): string =>
  (result as { content: { text: string }[] }).content[0]?.text ?? "";

/** An upstream engine tools peer whose `tools/list` answers `pages` in turn, by cursor. */
function enginePeer(pages: readonly { tools: unknown[]; nextCursor?: string }[]) {
  const listed: unknown[] = [];
  const handle = vi.fn(async (method: string, params: unknown) => {
    if (method === "tools/list") {
      listed.push(params);
      const cursor = (params as { cursor?: string } | undefined)?.cursor;
      return pages[cursor === undefined ? 0 : Number(cursor)];
    }
    return { content: [{ type: "text", text: JSON.stringify(params) }] };
  });
  const toEngine = new PassThrough();
  const fromEngine = new PassThrough();
  connectMcp(toEngine, fromEngine, handle);
  return { peer: connectMcp(fromEngine, toEngine), handle, listed };
}

describe("serveLocalMcp", () => {
  it("answers the handshake and lists the built-in tools in order with their hints", async () => {
    const { client, served, disconnect } = start(vi.fn<StackraRunner>());

    await expect(
      client.request("initialize", { protocolVersion: "2025-06-18", capabilities: {} }),
    ).resolves.toEqual({
      protocolVersion: "2025-06-18",
      capabilities: { tools: {}, resources: {}, prompts: {} },
      serverInfo: { name: "stackra", version: "1.2.3" },
    });
    await expect(
      client.request("initialize", { protocolVersion: "1999-01-01" }),
    ).resolves.toMatchObject({ protocolVersion: "2025-11-25" });
    await expect(client.request("ping")).resolves.toEqual({});

    const { tools } = (await client.request("tools/list")) as {
      tools: { name: string; inputSchema: Record<string, unknown>; annotations: unknown }[];
    };
    expect(tools.map((tool) => tool.name)).toEqual([
      "app_info",
      "manifest",
      "routes",
      "logs",
      "last_error",
      "browser_logs",
      "new",
      "gen",
      "validate",
      "check",
      "verify",
      "test",
      "typecheck",
      "lint",
      "design_components",
      "design_component",
      "design_search",
      "design_icons",
      "design_tokens",
      "design_rules",
      "design_check",
    ]);
    const byName = new Map(tools.map((tool) => [tool.name, tool]));
    expect(byName.get("manifest")?.annotations).toEqual({ readOnlyHint: true });
    expect(byName.get("gen")?.annotations).toEqual({
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: true,
    });
    expect(byName.get("new")?.annotations).toEqual({
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: false,
    });
    expect(byName.get("new")?.inputSchema).toMatchObject({
      type: "object",
      required: ["kind", "name"],
      additionalProperties: false,
    });
    // With no `newKinds` the server holds no list of its own: the CLI refuses an unknown kind when it runs.
    expect(
      (byName.get("new")?.inputSchema["properties"] as { kind?: { enum?: unknown } } | undefined)
        ?.kind?.enum,
    ).toBeUndefined();
    expect(byName.get("design_search")?.annotations).toEqual({ readOnlyHint: true });

    await expect(client.request("completion/complete")).rejects.toMatchObject({ code: -32_601 });
    disconnect();
    await expect(served).resolves.toBeUndefined();
  });

  it("answers every piped request before it resolves when the input ends (R17)", async () => {
    // The requests of `printf … | stackra mcp`: the input ends right after the last one, before any answer is out.
    const input = new PassThrough();
    const output = new PassThrough();
    const lines: string[] = [];
    output.on("data", (chunk: Buffer) =>
      lines.push(...chunk.toString().split("\n").filter(Boolean)),
    );
    const served = serveLocalMcp({
      version: "1.2.3",
      root,
      input,
      output,
      run: vi.fn<StackraRunner>(),
      encore: fakeEngineTools().peer,
      skills: SKILLS,
      design: fakeSources(root),
    });
    input.end(
      [
        '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2024-11-05"}}',
        '{"jsonrpc":"2.0","method":"notifications/initialized"}',
        '{"jsonrpc":"2.0","id":2,"method":"tools/list"}',
        "",
      ].join("\n"),
    );
    await expect(served).resolves.toBeUndefined();
    await vi.waitFor(() => expect(lines).toHaveLength(2));
    const answers = lines.map((line) => JSON.parse(line) as { id: number; result: unknown });
    expect(answers.map((answer) => answer.id)).toEqual([1, 2]);
    const listed = answers[1]?.result as { tools: { name: string }[] } | undefined;
    expect(listed?.tools.map((tool) => tool.name)).toEqual([
      "app_info",
      "manifest",
      "routes",
      "logs",
      "last_error",
      "browser_logs",
      "new",
      "gen",
      "validate",
      "check",
      "verify",
      "test",
      "typecheck",
      "lint",
      "design_components",
      "design_component",
      "design_search",
      "design_icons",
      "design_tokens",
      "design_rules",
      "design_check",
      "runtime_call_endpoint",
    ]);
  });

  it("reads manifests by member and section, refusing a section or member there is not", async () => {
    const { client, disconnect } = start(vi.fn<StackraRunner>());

    const all = await call(client, "manifest");
    expect(all.isError).toBe(false);
    expect(all.structuredContent).toMatchObject({ ok: true, diagnostics: [] });
    expect(all.structuredContent.data).toEqual([
      expect.objectContaining({ member: "web" }),
      expect.objectContaining({ member: "commerce" }),
    ]);

    const routes = await call(client, "manifest", { member: "web", section: "routes" });
    expect(routes.structuredContent.data).toEqual([
      { member: "web", routes: [expect.objectContaining({ key: "orders" })] },
    ]);
    const byFolder = await call(client, "manifest", {
      member: "services/commerce/",
      section: "events",
    });
    expect(byFolder.structuredContent.data).toEqual([{ member: "commerce", events: [] }]);

    // A section is only ever one the manifests hold; the refusal names them.
    const unknownSection = await call(client, "manifest", { section: "settings" });
    expect(unknownSection.isError).toBe(true);
    expect(unknownSection.structuredContent.error).toMatchObject({
      message: 'No manifest has a "settings" section',
      fix: "name one of: actions, events, kind, member, package, routes, version",
    });
    expect(unknownSection.structuredContent.diagnostics).toEqual([
      expect.objectContaining({
        phase: "manifest",
        severity: "error",
        message: 'No manifest has a "settings" section',
        fix: "name one of: actions, events, kind, member, package, routes, version",
      }),
    ]);

    const unknownMember = await call(client, "manifest", { member: "billing" });
    expect(unknownMember.isError).toBe(true);
    expect(unknownMember.structuredContent.error?.fix).toBe(
      "name one of: web, packages/data/search, commerce",
    );

    const noManifest = await call(client, "manifest", { member: "@acme/search" });
    expect(noManifest.structuredContent.error).toMatchObject({
      message: "@acme/search has no stackra.manifest.json yet",
      fix: "stackra gen",
    });
    disconnect();
  });

  it("answers the app facts: package, environment, runway, members and dev ports", async () => {
    writeFileSync(
      join(root, "runway.yaml"),
      ["version: 3", "project: acme", "environments: {}", ""].join("\n"),
    );
    writeJson(".stackra/dev/ports.json", {
      version: 1,
      environment: "dev",
      lane: 2,
      members: { web: { url: "http://localhost:5175", port: 5175, host: "localhost" } },
      infra: { postgres: { url: "postgres://localhost:5434", port: 5434 } },
    });
    const { client, disconnect } = start(vi.fn<StackraRunner>(), {
      env: { STACKRA_ENVIRONMENT: "test" },
    });

    const facts = await call(client, "app_info");
    expect(facts.isError).toBe(false);
    expect(facts.structuredContent.data).toMatchObject({
      root,
      package: { name: "acme", version: "0.1.0", packageManager: "pnpm@12.16.1" },
      node: process.version,
      environment: { name: "test", deployed: false },
      // The runway reader fills the default environments; no provider is declared.
      runway: {
        project: "acme",
        environments: ["dev", "preview", "staging", "production"],
        providers: [],
      },
      members: [
        {
          member: "web",
          package: "@acme/web",
          path: "apps/web",
          kind: "app",
          sections: { routes: 1 },
        },
        {
          member: null,
          package: "@acme/search",
          path: "packages/data/search",
          kind: "package",
          sections: null,
        },
        {
          member: "commerce",
          path: "services/commerce",
          kind: "service",
          sections: { actions: 3, events: 0 },
        },
      ],
      dev: {
        environment: "dev",
        lane: 2,
        members: { web: { url: "http://localhost:5175", port: 5175 } },
        infra: { postgres: { url: "postgres://localhost:5434", port: 5434 } },
      },
    });

    writeFileSync(join(root, "runway.yaml"), "version: [\n");
    const broken = await call(client, "app_info");
    expect(broken.structuredContent.data).toMatchObject({
      runway: { error: expect.stringContaining("runway.yaml") },
    });
    disconnect();
  });

  it("lists the HTTP endpoints by path and the app pages, filtered", async () => {
    const { client, disconnect } = start(vi.fn<StackraRunner>());

    const routes = await call(client, "routes");
    expect(routes.structuredContent.data).toEqual({
      endpoints: [
        {
          member: "commerce",
          method: "GET",
          path: "/orders",
          action: "orders.order.list@1",
          kind: "query",
        },
        {
          member: "commerce",
          method: "POST",
          path: "/orders/cancel",
          action: "orders.order.cancel@1",
          kind: "action",
          permission: "orders.order.cancel",
          risk: "L2",
        },
      ],
      pages: [{ member: "web", key: "orders", file: "src/routes/orders.route.ts" }],
    });

    const cancel = await call(client, "routes", { member: "commerce", search: "CANCEL" });
    expect(cancel.structuredContent.data).toEqual({
      endpoints: [expect.objectContaining({ path: "/orders/cancel" })],
      pages: [],
    });
    disconnect();
  });

  it("runs new, gen, validate and verify through the CLI runner with structured results", async () => {
    const run = vi.fn<StackraRunner>(async (args) => {
      if (args[0] === "explain") return explained(args[1]);
      if (args[0] === "verify")
        return {
          exitCode: 1,
          output:
            "lint: 3 files\n" +
            JSON.stringify(
              [
                {
                  phase: "lint",
                  rule: "eslint(no-debugger)",
                  path: "a.ts",
                  line: 3,
                  severity: "error",
                },
                { phase: "docs", rule: "contract", path: "b.ts", line: null, severity: "warning" },
              ],
              null,
              2,
            ) +
            "\n",
        };
      if (args[0] === "gen")
        return {
          exitCode: 1,
          output:
            "\u001B[31msrc/a.ts:4:3 error shape_number_kind Orders: a number needs a kind\u001B[39m\n" +
            "  fix: use @Int\ngen: 1 error(s) in .; nothing was written\n",
        };
      return { exitCode: 0, output: "Created packages/data/loyalty-kit\n" };
    });
    const { client, disconnect } = start(run);

    const created = await call(client, "new", {
      kind: "package",
      name: "loyalty-kit",
      category: "data",
      description: "--looks-like-a-flag",
      port: 3700,
      dryRun: true,
    });
    expect(created.isError).toBe(false);
    expect(created.structuredContent.data).toMatchObject({
      command:
        "stackra new package loyalty-kit --category=data --description=--looks-like-a-flag --port=3700 --dry-run",
      cwd: ".",
      exitCode: 0,
      ok: true,
      output: "Created packages/data/loyalty-kit\n",
    });

    const generated = await call(client, "gen", { check: true, member: "commerce" });
    expect(generated.isError).toBe(true);
    expect(generated.structuredContent).toEqual({
      ok: false,
      diagnostics: [
        {
          phase: "gen",
          file: "services/commerce/src/a.ts",
          line: 4,
          column: 3,
          severity: "error",
          code: "shape_number_kind",
          message: "Orders: a number needs a kind",
          fix: "use @Int",
          docsUrl: SHAPES_DOCS,
        },
      ],
      data: expect.objectContaining({
        command: "stackra gen --check",
        cwd: "services/commerce",
        exitCode: 1,
        log: ".stackra/logs/last-gen.log",
        errors: 1,
        warnings: 0,
      }),
    });
    expect(generated.structuredContent.data).not.toHaveProperty("diagnostics");

    expect((await call(client, "validate")).structuredContent).toMatchObject({
      ok: true,
      diagnostics: [],
    });
    const verified = await call(client, "verify", { keepGoing: true });
    expect(verified.isError).toBe(true);
    expect(verified.structuredContent).toMatchObject({
      ok: false,
      diagnostics: [
        { phase: "lint", code: "eslint(no-debugger)", file: "a.ts", line: 3, severity: "error" },
        { phase: "docs", code: "contract", file: "b.ts", severity: "warning" },
      ],
      data: {
        command: "stackra verify --format=json --keep-going",
        report: true,
        counts: { lint: { errors: 1, warnings: 0 }, docs: { errors: 0, warnings: 1 } },
      },
    });

    // Each distinct code is looked up once through `stackra explain`; only a listed one gets a link.
    expect(
      run.mock.calls.filter(([args]) => args[0] === "explain").map(([args]) => args[1]),
    ).toEqual(["shape_number_kind", "eslint(no-debugger)", "contract"]);
    expect(commandCalls(run)).toEqual([
      [
        [
          "new",
          "package",
          "loyalty-kit",
          "--category=data",
          "--description=--looks-like-a-flag",
          "--port=3700",
          "--dry-run",
        ],
        undefined,
      ],
      [["gen", "--check"], { cwd: join(root, "services/commerce") }],
      [["validate"], undefined],
      [["verify", "--format=json", "--keep-going"], undefined],
    ]);
    disconnect();
  });

  it("lists and takes exactly the kinds the CLI passes as newKinds, app kinds included (STA-3659)", async () => {
    const run = vi.fn<StackraRunner>(async () => ({ exitCode: 0, output: "ok\n" }));
    const { client, served, disconnect } = start(run, {
      newKinds: ["package", "service", "app:console", "action"],
    });

    const { tools } = (await client.request("tools/list")) as {
      tools: { name: string; inputSchema: { properties: { kind: { enum?: string[] } } } }[];
    };
    expect(tools.find((tool) => tool.name === "new")?.inputSchema.properties.kind.enum).toEqual([
      "package",
      "service",
      "app:console",
      "action",
    ]);

    const created = await call(client, "new", { kind: "app:console", name: "admin", dryRun: true });
    expect(created.isError).toBe(false);
    expect(created.structuredContent.data).toMatchObject({
      command: "stackra new app:console admin --dry-run",
    });
    // A feature kind runs in the service `member` names, as `stackra new` does inside a service.
    const action = await call(client, "new", {
      kind: "action",
      name: "refund-order",
      member: "commerce",
      model: "order",
    });
    expect(action.structuredContent.data).toMatchObject({
      command: "stackra new action refund-order --model=order",
      cwd: "services/commerce",
    });
    // A kind the CLI did not list is refused, naming the kinds there are, before the runner is called.
    const refused = await call(client, "new", { kind: "app:web", name: "site" });
    expect(refused.isError).toBe(true);
    expect(refused.structuredContent.error).toMatchObject({
      message: 'stackra new takes no kind "app:web"',
      fix: "name one of: package, service, app:console, action",
    });
    // The refusal is the report's one diagnostic, of the `new` phase.
    expect(refused.structuredContent.diagnostics).toEqual([
      expect.objectContaining({
        phase: "new",
        severity: "error",
        message: 'stackra new takes no kind "app:web"',
      }),
    ]);
    expect(commandCalls(run).map(([args, at]) => [args, at?.cwd])).toEqual([
      [["new", "app:console", "admin", "--dry-run"], undefined],
      [["new", "action", "refund-order", "--model=order"], join(root, "services/commerce")],
    ]);
    disconnect();
    await expect(served).resolves.toBeUndefined();
  });

  it("serves the design tools from the design sources, read-only, and none with design: null (STA-3660)", async () => {
    /** A server over `design`, and its client. */
    const serve = (design: DesignSources | null, tools: readonly LocalTool[] = []) => {
      const toServer = new PassThrough();
      const toClient = new PassThrough();
      const served = serveLocalMcp({
        version: "1.2.3",
        root,
        input: toServer,
        output: toClient,
        run: vi.fn<StackraRunner>(),
        encore: null,
        tools,
        skills: SKILLS,
        design,
      });
      return { client: connectMcp(toClient, toServer), served, end: () => toServer.end() };
    };

    const missingUi = {
      ...fakeSources(root),
      icons: () => {
        throw new DesignSourceError("source-unavailable", "Set STACKRA_UI_DIR.");
      },
    };
    const { client, served, end } = serve(missingUi);
    const { tools } = (await client.request("tools/list")) as {
      tools: { name: string; annotations: unknown; inputSchema: { required?: string[] } }[];
    };
    const search = tools.find((tool) => tool.name === "design_search");
    expect(search).toMatchObject({
      annotations: { readOnlyHint: true },
      inputSchema: { required: ["query"] },
    });

    const component = await client.request("tools/call", {
      name: "design_component",
      arguments: { name: "button" },
    });
    expect(component).toMatchObject({
      isError: false,
      structuredContent: { ok: true, name: "Button" },
    });
    // A missing source and bad arguments are failed results the agent can read, not protocol errors.
    await expect(
      client.request("tools/call", { name: "design_icons", arguments: {} }),
    ).resolves.toMatchObject({
      isError: true,
      structuredContent: { error: { code: "source-unavailable" } },
    });
    await expect(
      client.request("tools/call", { name: "design_search", arguments: { query: "" } }),
    ).resolves.toMatchObject({
      isError: true,
      structuredContent: { error: { code: "invalid-input" } },
    });
    end();
    await served;

    // A command tool of the same name replaces the design tool.
    const own: LocalTool = {
      name: "design_rules",
      description: "The app's own rules",
      inputSchema: { type: "object" },
      readOnly: true,
      invoke: async () => ({ document: { ok: true, data: { own: true } }, exitCode: 0 }),
    };
    const replaced = serve(fakeSources(root), [own]);
    const listed = (await replaced.client.request("tools/list")) as { tools: { name: string }[] };
    expect(listed.tools.filter((tool) => tool.name === "design_rules")).toHaveLength(1);
    await expect(
      replaced.client.request("tools/call", { name: "design_rules", arguments: {} }),
    ).resolves.toMatchObject({ structuredContent: { ok: true, data: { own: true } } });
    replaced.end();
    await replaced.served;

    const none = serve(null);
    const bare = (await none.client.request("tools/list")) as { tools: { name: string }[] };
    expect(bare.tools.some((tool) => tool.name.startsWith("design_"))).toBe(false);
    await expect(
      none.client.request("tools/call", { name: "design_rules", arguments: {} }),
    ).rejects.toMatchObject({ code: -32_602 });
    none.end();
    await none.served;
  });

  it("runs test, typecheck, lint and check in a member and reads their results", async () => {
    const outputs: Record<string, string> = {
      test: [
        " FAIL  src/a.test.ts > orders > cancels",
        "AssertionError: expected 1 to be 2",
        "",
        " Test Files  1 failed | 2 passed (3)",
        "      Tests  1 failed | 9 passed | 1 skipped (11)",
      ].join("\n"),
      typecheck:
        "src/a.ts(2,14): error TS2322: Type 'string' is not assignable to type 'number'.\n",
      lint: "\n  ! eslint(no-debugger): `debugger` statement is not allowed\n   ,-[src/c.ts:3:1]\n",
      check: "[]\n",
    };
    const run = vi.fn<StackraRunner>(async (args) =>
      args[0] === "explain"
        ? explained(args[1])
        : {
            exitCode: args[0] === "check" || args[0] === "lint" ? 0 : 1,
            output: outputs[args[0] ?? ""] ?? "",
          },
    );
    const { client, disconnect } = start(run);

    const tested = await call(client, "test", { member: "commerce", tier: "int" });
    expect(tested.isError).toBe(true);
    expect(tested.structuredContent.diagnostics).toEqual([
      {
        phase: "test",
        severity: "error",
        file: "services/commerce/src/a.test.ts",
        message: "orders > cancels: AssertionError: expected 1 to be 2",
      },
    ]);
    expect(tested.structuredContent.data).toMatchObject({
      command: "stackra test --tier=int",
      cwd: "services/commerce",
      log: ".stackra/logs/last-test.log",
      tests: {
        files: { passed: 2, failed: 1, skipped: 0 },
        tests: { passed: 9, failed: 1, skipped: 1, todo: 0 },
        failures: [
          {
            file: "src/a.test.ts",
            test: "orders > cancels",
            message: "AssertionError: expected 1 to be 2",
          },
        ],
      },
    });

    // The full output is on disk; the result names it.
    expect(readFileSync(join(root, ".stackra/logs/last-test.log"), "utf8")).toBe(
      `$ stackra test --tier=int\n# in services/commerce\n${outputs["test"]}\n` +
        `# exit 1 after ${String(tested.structuredContent.data?.["durationMs"])} ms\n`,
    );

    const typed = await call(client, "typecheck", { member: "commerce" });
    expect(typed.structuredContent).toMatchObject({
      ok: false,
      diagnostics: [
        {
          phase: "typecheck",
          file: "services/commerce/src/a.ts",
          line: 2,
          column: 14,
          code: "TS2322",
          severity: "error",
        },
      ],
      data: { errors: 1, log: ".stackra/logs/last-typecheck.log" },
    });

    const linted = await call(client, "lint");
    expect(linted.isError).toBe(false);
    expect(linted.structuredContent).toMatchObject({
      ok: true,
      diagnostics: [
        {
          phase: "lint",
          file: "src/c.ts",
          line: 3,
          code: "eslint(no-debugger)",
          severity: "warning",
        },
      ],
      data: { cwd: ".", errors: 0, warnings: 1 },
    });

    const checked = await call(client, "check", { only: ["format", "lint"], withTests: true });
    expect(checked.structuredContent).toMatchObject({
      ok: true,
      diagnostics: [],
      data: {
        command: "stackra check --format=json --only=format,lint --with-tests",
        report: true,
        counts: {},
      },
    });

    expect(commandCalls(run).map(([args, at]) => [args, at?.cwd])).toEqual([
      [["test", "--tier=int"], join(root, "services/commerce")],
      [["typecheck"], join(root, "services/commerce")],
      [["lint"], undefined],
      [["check", "--format=json", "--only=format,lint", "--with-tests"], undefined],
    ]);
    disconnect();
  });

  it("returns a bad input as a tool error and runs nothing; an unknown tool is a protocol error", async () => {
    const run = vi.fn<StackraRunner>();
    const { client, disconnect } = start(run);

    for (const [name, args] of [
      ["new", { kind: "--force", name: "x" }],
      ["new", { kind: "package", name: "--force" }],
      ["gen", { extra: 1 }],
      ["check", { only: ["lint", "deploy"] }],
      ["test", { tier: "load" }],
      ["test", { member: "billing" }],
    ] as const) {
      const refused = await call(client, name, args);
      expect(refused.isError, `${name} ${JSON.stringify(args)}`).toBe(true);
      expect(refused.structuredContent.ok).toBe(false);
      expect(refused.structuredContent.diagnostics).toEqual([
        expect.objectContaining({ phase: name, severity: "error", code: expect.any(String) }),
      ]);
    }
    await expect(client.request("tools/call", { name: "deploy" })).rejects.toMatchObject({
      code: -32_602,
    });
    await expect(
      client.request("tools/call", { name: "runtime_call_endpoint" }),
    ).rejects.toMatchObject({ code: -32_602 });
    expect(run).not.toHaveBeenCalled();
    disconnect();
  });

  // The truthful list: whatever the server advertises (built-in, host, design and engine tools), a call by that name
  // reaches a handler. A bad input is a tool result the agent can read, never "Unknown tool".
  it("answers a call to every tool it lists: none is an unknown tool", async () => {
    const run = vi.fn<StackraRunner>(async () => ({ exitCode: 0, output: "" }));
    const explain: LocalTool = {
      name: "explain",
      description: "Explain an error code",
      inputSchema: { type: "object" },
      readOnly: true,
      invoke: async () => ({ document: { ok: true }, exitCode: 0 }),
    };
    const { client, served, disconnect } = start(run, {
      encore: fakeEngineTools().peer,
      tools: [explain],
      newKinds: ["package", "service"],
    });
    const { tools } = (await client.request("tools/list")) as { tools: { name: string }[] };
    expect(tools.map((tool) => tool.name)).toEqual(
      expect.arrayContaining(["new", "explain", "design_check", "runtime_call_endpoint"]),
    );
    for (const { name } of tools)
      await expect(client.request("tools/call", { name, arguments: {} }), name).resolves.toBeTypeOf(
        "object",
      );
    disconnect();
    await served;
  });

  it("refuses a writing tool on a deployed target and still answers a read-only one", async () => {
    const run = vi.fn<StackraRunner>(async () => ({ exitCode: 0, output: "" }));
    const deployed = start(run, { env: { STACKRA_ENVIRONMENT: "production" } });

    const refused = await call(deployed.client, "gen");
    expect(refused).toMatchObject({
      isError: true,
      structuredContent: {
        ok: false,
        diagnostics: [
          {
            phase: "gen",
            code: "deployed_target",
            severity: "error",
            message:
              "gen writes, and the server runs in production (STACKRA_ENVIRONMENT): " +
              "the local developer MCP only writes in dev or test",
            fix:
              "run it from a local checkout through `stackra mcp` or `stackra dev` (they set " +
              "STACKRA_ENVIRONMENT=dev), or through the deploy path for that environment",
          },
        ],
        error: {
          code: "deployed_target",
          message:
            "gen writes, and the server runs in production (STACKRA_ENVIRONMENT): " +
            "the local developer MCP only writes in dev or test",
        },
      },
    });
    expect((await call(deployed.client, "manifest", { member: "web" })).isError).toBe(false);
    expect((await call(deployed.client, "validate")).isError).toBe(false);
    expect(run).toHaveBeenCalledTimes(1);
    expect(run.mock.calls[0]?.[0]).toEqual(["validate"]);
    deployed.disconnect();

    // A local server still refuses a host tool call that names a deployed environment.
    const invoke = vi.fn<LocalTool["invoke"]>(async () => ({
      document: { ok: true },
      exitCode: 0,
    }));
    const settings: LocalTool = {
      name: "settings_apply",
      description: "Apply settings",
      inputSchema: { type: "object" },
      readOnly: false,
      invoke,
    };
    const local = start(vi.fn<StackraRunner>(), {
      tools: [settings],
      env: { STACKRA_ENVIRONMENT: "dev" },
    });
    expect(await call(local.client, "settings_apply", { env: "staging" })).toMatchObject({
      isError: true,
      structuredContent: { error: { code: "deployed_target" } },
    });
    expect(await call(local.client, "settings_apply", { env: "dev" })).toMatchObject({
      isError: false,
    });
    expect(invoke).toHaveBeenCalledTimes(1);
    local.disconnect();
  });

  it("refuses every writing tool when STACKRA_ENVIRONMENT is unset, and still answers a read-only one", async () => {
    const run = vi.fn<StackraRunner>(async () => ({ exitCode: 0, output: "" }));
    const unset = start(run, { env: {} });
    for (const name of ["gen", "new", "test", "lint"])
      expect(await call(unset.client, name, { kind: "package", name: "x" })).toMatchObject({
        isError: true,
        structuredContent: {
          ok: false,
          error: {
            code: "deployed_target",
            message: expect.stringContaining(
              "the server's STACKRA_ENVIRONMENT is unset, so it may be a deployed runtime",
            ),
            fix: expect.stringContaining("STACKRA_ENVIRONMENT=dev"),
          },
        },
      });
    expect((await call(unset.client, "manifest", { member: "web" })).isError).toBe(false);
    // app_info names no environment and counts the server as deployed.
    expect((await call(unset.client, "app_info")).structuredContent.data).toMatchObject({
      environment: { name: null, deployed: true },
    });
    expect(run).not.toHaveBeenCalled();
    unset.disconnect();

    // The same call on a server that says dev runs.
    const dev = start(run, { env: { STACKRA_ENVIRONMENT: "dev" } });
    expect((await call(dev.client, "gen")).isError).toBe(false);
    expect(run).toHaveBeenCalledTimes(1);
    dev.disconnect();
  });

  it("proxies every page of engine tools as runtime_<name>, forwards calls under the engine's own name, and guards its writes", async () => {
    const engine = enginePeer([
      {
        tools: [
          {
            name: "call_endpoint",
            description: "Call an endpoint",
            inputSchema: { type: "object" },
          },
        ],
        nextCursor: "1",
      },
      {
        tools: [
          {
            name: "get_traces",
            description: "Read traces",
            inputSchema: { type: "object" },
            annotations: { readOnlyHint: true },
          },
        ],
      },
    ]);

    const { client, served, disconnect } = start(vi.fn<StackraRunner>(), {
      encore: engine.peer,
      env: { STACKRA_ENVIRONMENT: "staging" },
    });
    const { tools } = (await client.request("tools/list")) as { tools: { name: string }[] };
    expect(tools.slice(-2)).toEqual([
      {
        name: "runtime_call_endpoint",
        description: "Call an endpoint",
        inputSchema: { type: "object" },
      },
      {
        name: "runtime_get_traces",
        description: "Read traces",
        inputSchema: { type: "object" },
        annotations: { readOnlyHint: true },
      },
    ]);
    expect(engine.listed).toEqual([{}, { cursor: "1" }]);

    const traces = (await client.request("tools/call", {
      name: "runtime_get_traces",
      arguments: { service: "commerce" },
    })) as { content: { text: string }[] };
    expect(JSON.parse(traces.content[0]?.text ?? "")).toEqual({
      name: "get_traces",
      arguments: { service: "commerce" },
    });
    // The engine does not say call_endpoint is read-only, so a deployed server refuses it.
    expect(await call(client, "runtime_call_endpoint", { service: "commerce" })).toMatchObject({
      isError: true,
      structuredContent: { error: { code: "deployed_target" } },
    });

    // No alias: the old engine-named prefix is an unknown tool, and nothing reaches the engine.
    engine.handle.mockClear();
    await expect(
      client.request("tools/call", { name: "encore_call_endpoint", arguments: {} }),
    ).rejects.toMatchObject({ code: -32_602, message: "Unknown tool: encore_call_endpoint" });
    expect(engine.handle).not.toHaveBeenCalled();

    disconnect();
    await served;
    await expect(engine.peer.closed).resolves.toBeUndefined();
  });

  it("tells an agent that the engine's query_database runs with no tenant and points it to db_query", async () => {
    const upstreamHandle = vi.fn(async (method: string, params: unknown) =>
      method === "tools/list"
        ? {
            tools: [
              { name: "query_database", description: "Run SQL", inputSchema: { type: "object" } },
              { name: "get_traces", description: "List traces", inputSchema: { type: "object" } },
            ],
          }
        : { content: [{ type: "text", text: JSON.stringify(params) }] },
    );
    const toEncore = new PassThrough();
    const fromEncore = new PassThrough();
    connectMcp(toEncore, fromEncore, upstreamHandle);
    const encore = connectMcp(fromEncore, toEncore);

    const { client, served, disconnect } = start(vi.fn<StackraRunner>(), { encore });
    const { tools } = (await client.request("tools/list")) as {
      tools: { name: string; description: string }[];
    };
    const query = tools.find((tool) => tool.name === "runtime_query_database");
    expect(query?.description).toMatch(
      /^Runs with no tenant set: a table under row-level security answers no rows/,
    );
    expect(query?.description).toContain("`db_query`");
    expect(query?.description).toContain("never turn row-level security off");
    expect(query?.description.endsWith("Run SQL")).toBe(true);
    expect(tools.find((tool) => tool.name === "runtime_get_traces")?.description).toBe(
      "List traces",
    );

    const called = await client.request("tools/call", {
      name: "runtime_query_database",
      arguments: { query: "select 1" },
    });
    expect(JSON.parse(textOf(called))).toEqual({
      name: "query_database",
      arguments: { query: "select 1" },
    });

    disconnect();
    await served;
  });

  it("serves host tools with their own schema and handler, replacing a built-in of the same name", async () => {
    const doctor: LocalTool = {
      name: "validate",
      description: "Check the machine",
      inputSchema: {
        type: "object",
        properties: { quick: { type: "boolean" } },
        additionalProperties: false,
      },
      readOnly: true,
      invoke: async (input) => ({
        document: { ok: false, data: [{ name: "git", status: "fail", input }] },
        exitCode: 1,
      }),
    };
    const run = vi.fn<StackraRunner>();
    const { client, served, disconnect } = start(run, { tools: [doctor] });

    const { tools } = (await client.request("tools/list")) as {
      tools: { name: string; description: string; annotations: unknown }[];
    };
    expect(tools.filter((tool) => tool.name === "validate")).toEqual([
      expect.objectContaining({
        description: "Check the machine",
        annotations: { readOnlyHint: true },
      }),
    ]);
    expect(tools.findIndex((tool) => tool.name === "validate")).toBe(8);
    const result = await client.request("tools/call", {
      name: "validate",
      arguments: { quick: true },
    });
    expect(result).toMatchObject({
      structuredContent: {
        ok: false,
        data: [{ name: "git", status: "fail", input: { quick: true } }],
      },
      isError: true,
    });
    expect(run).not.toHaveBeenCalled();

    disconnect();
    await served;
  });

  // P-005: whatever revision a client asks for, the three capabilities are advertised and each one's list answers.
  it("advertises tools, resources and prompts for every revision, and each capability's list method answers", async () => {
    const { client, served, disconnect } = start(vi.fn<StackraRunner>());
    const lists: Record<string, readonly string[]> = {
      tools: ["tools/list"],
      resources: ["resources/list", "resources/templates/list"],
      prompts: ["prompts/list"],
    };

    for (const protocolVersion of [...MCP_PROTOCOL_VERSIONS, "1999-01-01"]) {
      const { capabilities } = (await client.request("initialize", {
        protocolVersion,
        capabilities: {},
      })) as { capabilities: Record<string, object> };
      expect(Object.keys(capabilities).toSorted(), protocolVersion).toEqual([
        "prompts",
        "resources",
        "tools",
      ]);
      for (const capability of Object.keys(capabilities)) {
        for (const method of lists[capability] ?? []) {
          await expect(client.request(method), method).resolves.toBeTypeOf("object");
        }
      }
    }

    disconnect();
    await served;
  });

  it("serves the guidelines, the manifests, the rules and the skills as resources", async () => {
    const { client, served, disconnect } = start(vi.fn<StackraRunner>());

    const { resources } = (await client.request("resources/list")) as {
      resources: { uri: string; name: string; mimeType: string }[];
    };
    expect(resources.map((resource) => resource.uri)).toEqual([
      "stackra://guidelines",
      "stackra://manifest",
      "stackra://manifest/web",
      "stackra://manifest/commerce",
      "stackra://rules/naming",
      "stackra://skills/backend-errors",
    ]);
    const { resourceTemplates } = (await client.request("resources/templates/list")) as {
      resourceTemplates: { uriTemplate: string }[];
    };
    expect(resourceTemplates.map((template) => template.uriTemplate)).toEqual([
      "stackra://manifest/{member}",
      "stackra://rules/{name}",
      "stackra://skills/{name}",
    ]);

    const guidelines = (await client.request("resources/read", {
      uri: "stackra://guidelines",
    })) as { contents: { uri: string; mimeType: string; text: string }[] };
    expect(guidelines.contents).toEqual([
      {
        uri: "stackra://guidelines",
        mimeType: "text/markdown",
        text: expect.stringContaining("## Naming\n\nUse whole words."),
      },
    ]);
    expect(guidelines.contents[0]?.text).toContain("`stackra://skills/backend-errors` (skill)");
    // The tool list decides how the tests run: the built-in `test` tool is listed, so `test`.
    expect(guidelines.contents[0]?.text).toContain("the tests with the `test` tool");

    const manifest = (await client.request("resources/read", {
      uri: "stackra://manifest/commerce",
    })) as { contents: { text: string }[] };
    expect(JSON.parse(manifest.contents[0]?.text ?? "")).toMatchObject({
      member: "commerce",
      actions: expect.arrayContaining([expect.objectContaining({ key: "orders.order.cancel@1" })]),
    });

    await expect(
      client.request("resources/read", { uri: "stackra://manifest/billing" }),
    ).rejects.toMatchObject({
      code: -32_002,
      message: "Resource not found: stackra://manifest/billing",
    });
    await expect(client.request("resources/read", {})).rejects.toMatchObject({ code: -32_602 });

    disconnect();
    await served;
  });

  it("serves the recipes as prompts, each ending with gen --check and the tests", async () => {
    const test: LocalTool = {
      name: "test",
      description: "Run the tests",
      inputSchema: { type: "object" },
      readOnly: true,
      invoke: async () => ({ document: { ok: true }, exitCode: 0 }),
    };
    const { client, served, disconnect } = start(vi.fn<StackraRunner>(), { tools: [test] });

    const { prompts } = (await client.request("prompts/list")) as {
      prompts: { name: string; title: string; arguments: { name: string; required: boolean }[] }[];
    };
    expect(
      prompts.map((prompt) => [prompt.name, prompt.arguments.map((argument) => argument.name)]),
    ).toEqual([
      ["add-feature", ["feature", "member"]],
      ["fix-gen-drift", ["output"]],
      ["explain-refusal", ["code", "message"]],
    ]);

    const got = (await client.request("prompts/get", {
      name: "add-feature",
      arguments: { feature: "Refund an order", member: "commerce" },
    })) as {
      description: string;
      messages: { role: string; content: { type: string; text?: string } }[];
    };
    expect(got.messages.map((message) => [message.role, message.content.type])).toEqual([
      ["user", "text"],
      ["user", "resource"],
    ]);
    expect(got.messages[0]?.content.text).toContain("2. Run `stackra gen --check`");
    // A `test` command tool is served, so the recipe runs the tests through it.
    expect(got.messages[0]?.content.text).toContain("3. Run the tests with the `test` tool.");

    await expect(client.request("prompts/get", { name: "deploy" })).rejects.toMatchObject({
      code: -32_602,
      message: "Unknown prompt: deploy",
    });
    await expect(
      client.request("prompts/get", { name: "explain-refusal", arguments: {} }),
    ).rejects.toMatchObject({ code: -32_602 });
    await expect(client.request("prompts/get", {})).rejects.toMatchObject({ code: -32_602 });

    disconnect();
    await served;
  });

  it("serves the conventions @stackra/skills ships when no skills are given", async () => {
    const { client, served, disconnect } = start(vi.fn<StackraRunner>(), { skills: null });

    const { resources } = (await client.request("resources/list")) as {
      resources: { uri: string }[];
    };
    expect(resources.map((resource) => resource.uri)).toEqual(
      expect.arrayContaining([
        "stackra://rules/naming-and-casing",
        "stackra://skills/backend-errors",
        "stackra://skills/backend-author-an-action",
      ]),
    );
    const read = (await client.request("resources/read", {
      uri: "stackra://skills/backend-errors",
    })) as { contents: { text: string }[] };
    expect(read.contents[0]?.text).toContain("Refusal codes");

    disconnect();
    await served;
  });
  it("loads the skill set on the first resource or prompt request only, and once", async () => {
    const { client, served, disconnect } = start(vi.fn<StackraRunner>(), { skills: null });

    // The handshake and the tools never read the skill set: a session that only calls tools pays nothing for it.
    await client.request("initialize", { protocolVersion: "2025-06-18", capabilities: {} });
    await client.request("ping");
    await client.request("tools/list");
    await client.request("tools/call", { name: "manifest", arguments: {} });
    await client.request("prompts/list");
    await client.request("resources/templates/list");
    expect(loadSkillSet).not.toHaveBeenCalled();

    await client.request("resources/list");
    expect(loadSkillSet).toHaveBeenCalledTimes(1);
    await client.request("resources/read", { uri: "stackra://guidelines" });
    await client.request("prompts/get", { name: "fix-gen-drift", arguments: {} });
    expect(loadSkillSet).toHaveBeenCalledTimes(1);

    disconnect();
    await served;
  });

  it("answers an internal error when the skill set fails to load, and tries again on the next request", async () => {
    vi.mocked(loadSkillSet).mockImplementationOnce(() => {
      throw new AgentDocumentInvalidError("skills/broken/SKILL.md", [
        { path: "description", message: "Required" },
      ]);
    });
    const { client, served, disconnect } = start(vi.fn<StackraRunner>(), { skills: null });

    await expect(client.request("resources/list")).rejects.toMatchObject({
      code: -32_603,
      message: "skills/broken/SKILL.md is invalid: description: Required",
    });
    // The tools do not depend on the skill set and keep working.
    await expect(client.request("tools/list")).resolves.toBeTypeOf("object");
    // The failed load left nothing cached: the next request loads again, and this time it succeeds.
    await expect(
      client.request("prompts/get", { name: "explain-refusal", arguments: { code: "x_y" } }),
    ).resolves.toMatchObject({ messages: expect.any(Array) });
    expect(loadSkillSet).toHaveBeenCalledTimes(2);

    disconnect();
    await served;
  });

  // Owner ruling of 2026-12-04: users and agents see only Stackra, never the engine underneath. Everything the server
  // serves from its own text and the shipped skill set is read here, with an engine tools server proxied so the
  // proxied tool names are checked too. The fake engine's own descriptions name no engine; a real engine's
  // descriptions are its own text, passed through as they are.
  it("names no engine in any text or tool name it serves: tools, resources and prompts", async () => {
    const { peer: engine } = fakeEngineTools();
    const { client, served, disconnect } = start(vi.fn<StackraRunner>(), {
      encore: engine,
      skills: null,
    });
    const answers: [string, unknown][] = [];
    const ask = async (method: string, params?: unknown) => {
      const answer = await client.request(method, params);
      answers.push([`${method} ${JSON.stringify(params ?? {})}`, answer]);
      return answer;
    };

    await ask("initialize", { protocolVersion: "2025-06-18", capabilities: {} });
    await ask("tools/list");
    await ask("resources/templates/list");
    const { resources } = (await ask("resources/list")) as { resources: { uri: string }[] };
    for (const resource of resources) await ask("resources/read", { uri: resource.uri });
    const { prompts } = (await ask("prompts/list")) as { prompts: { name: string }[] };
    const promptArgs: Record<string, Record<string, string>[]> = {
      "add-feature": [
        { feature: "Refund an order" },
        { feature: "Refund an order", member: "commerce" },
      ],
      "fix-gen-drift": [{}, { output: "stale: services/commerce/stackra.manifest.json" }],
      "explain-refusal": [
        { code: "order_not_payable" },
        { code: "order_not_payable", message: "No" },
      ],
    };
    for (const prompt of prompts)
      for (const args of promptArgs[prompt.name] ?? [{}])
        await ask("prompts/get", { name: prompt.name, arguments: args });

    // Every listed skill and rule was read, so the check covers the whole shipped set, not a sample; and the proxied
    // tool is listed, so its served name is part of what the check reads.
    expect(resources.length).toBeGreaterThan(10);
    const listed = answers.find(([request]) => request.startsWith("tools/list"))?.[1] as {
      tools: { name: string }[];
    };
    expect(listed.tools.map((tool) => tool.name)).toContain("runtime_call_endpoint");
    expect(prompts.map((prompt) => prompt.name)).toEqual(Object.keys(promptArgs));
    const engineName = /.{0,40}encore.{0,40}/gi;
    expect(
      answers.flatMap(([request, answer]) =>
        [...JSON.stringify(answer).matchAll(engineName)].map((match) => `${request}: ${match[0]}`),
      ),
    ).toEqual([]);

    disconnect();
    await served;
  });

  it("stops when its signal aborts: the server resolves and the engine tools proxy closes", async () => {
    const toEngine = new PassThrough();
    const fromEngine = new PassThrough();
    connectMcp(toEngine, fromEngine, async () => ({ tools: [] }));
    const engine = connectMcp(fromEngine, toEngine);
    const controller = new AbortController();

    const { client, served } = start(vi.fn<StackraRunner>(), {
      encore: engine,
      signal: controller.signal,
    });
    await expect(client.request("ping")).resolves.toEqual({});
    controller.abort("SIGTERM");

    await expect(served).resolves.toBeUndefined();
    await expect(engine.closed).resolves.toBeUndefined();
  });

  it("stops at once on an abort after a piped input ended, with a tool call still running (R17)", async () => {
    // `printf … | stackra mcp` then SIGTERM: the input has ended and the server drains, waiting for a `validate` run
    // that has not finished. The abort must not wait for it.
    const input = new PassThrough();
    const controller = new AbortController();
    const run = vi.fn<StackraRunner>(() => new Promise(() => {}));
    const served = serveLocalMcp({
      version: "1.2.3",
      root,
      input,
      output: new PassThrough(),
      run,
      encore: null,
      skills: SKILLS,
      signal: controller.signal,
    });
    input.end(
      '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"validate","arguments":{}}}\n',
    );
    await vi.waitFor(() => expect(run.mock.calls[0]?.[0]).toEqual(["validate"]));
    controller.abort("SIGTERM");

    await expect(served).resolves.toBeUndefined();
  });

  it("does not wait for a client when its signal is already aborted", async () => {
    const controller = new AbortController();
    controller.abort("SIGTERM");

    const { served } = start(vi.fn<StackraRunner>(), { signal: controller.signal });

    await expect(served).resolves.toBeUndefined();
  });
});
