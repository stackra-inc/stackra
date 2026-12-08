/**
 * Stackra file contract:
 * Purpose: unit tests of `serveLocalMcp`: the handshake answers the client's protocol revision; `tools/list` holds the
 *          local tools and the engine's tools as `runtime_<name>` (no alias for the old prefix); `manifest` reads the
 *          committed manifests; `new`, `gen`, `validate` and `verify` run through the given CLI runner (the CLI's
 *          gates), with a failing exit marked as an error; with the CLI's `newKinds`, `new` lists and takes exactly
 *          those kinds (`app:console` included) and refuses any other (STA-3659); invalid arguments are refused before
 *          anything runs; an engine tool call is forwarded under the engine's own name; the server resolves when the
 *          client disconnects,
 *          or when its abort signal fires (a SIGTERM must not leave it reading standard input), closing the engine
 *          tools proxy too; a client that pipes its requests and ends its input (`printf … | stackra mcp`) still gets
 *          the `tools/list` answer, the engine's tools included, before the server resolves (STA-3462, R17), and
 *          an abort during that drain still stops it at once;
 *          command tools (STA-1966) are served with their own schema and handler, their `--json` document as the
 *          structured result; resources (`stackra://guidelines`, the manifests, the rules and skills) and prompts
 *          (`add-feature`, `fix-gen-drift`, `explain-refusal`) answer over the protocol, with the MCP error codes for
 *          an unknown URI, prompt or argument (STA-2919); the skill set is loaded on the first resource or prompt
 *          request only, once, and a failed load answers -32603 and is retried by the next request; no text the server
 *          serves (tool names and descriptions, every resource, every prompt) names the engine (owner ruling of
 *          2026-12-04); the engine's `query_database` is described as running with no tenant and points to
 *          `db_query` (STA-2906); the seven `design_*` tools are listed read-only after the local tools, answer from
 *          the given design sources (a missing source is a failed result, not a protocol error), give way to a
 *          command tool of the same name, and are not served with `design: null` (STA-3660).
 * Boundary: test only; in-memory streams, a fake runner, a fake engine tools peer and a throwaway repository in the
 *           OS temp directory. `loadSkillSet` is wrapped in a spy that runs the real loader unless a test overrides it
 *           once.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0282 (decision 5 and enforcement); R-29; STA-2919.
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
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

beforeEach(() => {
  vi.mocked(loadSkillSet).mockClear();
  root = mkdtempSync(join(tmpdir(), "stackra-mcp-"));
  mkdirSync(join(root, "services", "commerce"), { recursive: true });
  writeFileSync(
    join(root, "services", "commerce", "stackra.manifest.json"),
    JSON.stringify({
      member: "commerce",
      package: "@acme/service-commerce",
      version: "1",
      actions: [{ key: "orders.order.cancel@1" }],
    }),
  );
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

/** A started server and its client; `encore` is the upstream peer or `null`, `skills` `null` keeps the default. */
function start(
  run: StackraRunner,
  encore: McpPeer | null = null,
  tools: readonly LocalTool[] = [],
  skills: readonly AgentDocument[] | null = SKILLS,
  signal?: AbortSignal,
) {
  const toServer = new PassThrough();
  const toClient = new PassThrough();
  const served = serveLocalMcp({
    version: "1.2.3",
    root,
    input: toServer,
    output: toClient,
    run,
    encore,
    tools,
    ...(skills === null ? {} : { skills }),
    ...(signal === undefined ? {} : { signal }),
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

/** The text of a tool result. */
const textOf = (result: unknown): string =>
  (result as { content: { text: string }[] }).content[0]?.text ?? "";

describe("serveLocalMcp", () => {
  it("answers the handshake and lists the local tools", async () => {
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
    ).resolves.toMatchObject({
      protocolVersion: "2025-11-25",
    });
    await expect(client.request("ping")).resolves.toEqual({});

    const { tools } = (await client.request("tools/list")) as {
      tools: { name: string; inputSchema: object }[];
    };
    expect(tools.map((tool) => tool.name)).toEqual([
      "manifest",
      "new",
      "gen",
      "validate",
      "verify",
      "design_components",
      "design_component",
      "design_search",
      "design_icons",
      "design_tokens",
      "design_rules",
      "design_check",
    ]);
    expect(tools[1]?.inputSchema).toMatchObject({ type: "object", required: ["kind", "name"] });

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
      "manifest",
      "new",
      "gen",
      "validate",
      "verify",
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

  it("reads manifests, filtered by member and narrowed to a section", async () => {
    const { client, disconnect } = start(vi.fn<StackraRunner>());

    const all = await client.request("tools/call", { name: "manifest", arguments: {} });
    expect(JSON.parse(textOf(all))).toEqual([expect.objectContaining({ member: "commerce" })]);

    const actions = await client.request("tools/call", {
      name: "manifest",
      arguments: { member: "commerce", section: "actions" },
    });
    expect(JSON.parse(textOf(actions))).toEqual([
      { member: "commerce", actions: [{ key: "orders.order.cancel@1" }] },
    ]);

    const missing = await client.request("tools/call", {
      name: "manifest",
      arguments: { member: "billing" },
    });
    expect(missing).toMatchObject({ isError: true });
    disconnect();
  });

  it("runs every write and gate through the CLI runner", async () => {
    const run = vi.fn<StackraRunner>(async (args) =>
      args[0] === "verify"
        ? { exitCode: 1, output: "lint failed\n" }
        : { exitCode: 0, output: "ok\n" },
    );
    const { client, disconnect } = start(run);

    const created = await client.request("tools/call", {
      name: "new",
      arguments: { kind: "package", name: "loyalty-kit", flags: ["--category", "data"] },
    });
    expect(created).toMatchObject({ isError: false });
    expect(textOf(created)).toBe("$ stackra new package loyalty-kit --category data\nok\n\nexit 0");

    await client.request("tools/call", { name: "gen", arguments: { check: true } });
    await client.request("tools/call", { name: "validate" });
    const verified = await client.request("tools/call", { name: "verify", arguments: {} });
    expect(verified).toMatchObject({ isError: true });
    expect(textOf(verified)).toContain("lint failed");

    expect(run.mock.calls.map(([args]) => args)).toEqual([
      ["new", "package", "loyalty-kit", "--category", "data"],
      ["gen", "--check"],
      ["validate"],
      ["verify"],
    ]);
    disconnect();
  });

  it("lists and takes exactly the kinds the CLI passes as newKinds, app kinds included (STA-3659)", async () => {
    const run = vi.fn<StackraRunner>(async () => ({ exitCode: 0, output: "ok\n" }));
    const toServer = new PassThrough();
    const toClient = new PassThrough();
    const served = serveLocalMcp({
      version: "1.2.3",
      root,
      input: toServer,
      output: toClient,
      run,
      encore: null,
      skills: SKILLS,
      newKinds: ["package", "service", "app:console", "action"],
    });
    const client = connectMcp(toClient, toServer);

    const { tools } = (await client.request("tools/list")) as {
      tools: { name: string; inputSchema: { properties: { kind: { enum?: string[] } } } }[];
    };
    expect(tools.find((tool) => tool.name === "new")?.inputSchema.properties.kind.enum).toEqual([
      "package",
      "service",
      "app:console",
      "action",
    ]);

    const created = await client.request("tools/call", {
      name: "new",
      arguments: { kind: "app:console", name: "admin", flags: ["--dry-run"] },
    });
    expect(textOf(created)).toBe("$ stackra new app:console admin --dry-run\nok\n\nexit 0");
    // A kind the CLI did not list is refused by the schema, before the runner is called.
    await expect(
      client.request("tools/call", { name: "new", arguments: { kind: "app:web", name: "site" } }),
    ).rejects.toMatchObject({ code: -32_602 });
    expect(run.mock.calls.map(([args]) => args)).toEqual([
      ["new", "app:console", "admin", "--dry-run"],
    ]);
    toServer.end();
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
      invoke: async () => ({ document: { ok: true, own: true }, exitCode: 0 }),
    };
    const replaced = serve(fakeSources(root), [own]);
    const listed = (await replaced.client.request("tools/list")) as { tools: { name: string }[] };
    expect(listed.tools.filter((tool) => tool.name === "design_rules")).toHaveLength(1);
    await expect(
      replaced.client.request("tools/call", { name: "design_rules", arguments: {} }),
    ).resolves.toMatchObject({ structuredContent: { own: true } });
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

  it("refuses invalid arguments and unknown tools before running anything", async () => {
    const run = vi.fn<StackraRunner>();
    const { client, disconnect } = start(run);

    await expect(
      client.request("tools/call", { name: "new", arguments: { kind: "--force", name: "x" } }),
    ).rejects.toMatchObject({
      code: -32_602,
    });
    await expect(
      client.request("tools/call", { name: "gen", arguments: { extra: 1 } }),
    ).rejects.toMatchObject({ code: -32_602 });
    await expect(client.request("tools/call", { name: "deploy" })).rejects.toMatchObject({
      code: -32_602,
    });
    await expect(
      client.request("tools/call", { name: "runtime_call_endpoint" }),
    ).rejects.toMatchObject({ code: -32_602 });
    expect(run).not.toHaveBeenCalled();
    disconnect();
  });

  it("proxies the engine's tools as runtime_<name> and forwards calls under the engine's own name", async () => {
    const { peer: engine, handle } = fakeEngineTools();

    const { client, served, disconnect } = start(vi.fn<StackraRunner>(), engine);
    const { tools } = (await client.request("tools/list")) as { tools: { name: string }[] };
    expect(tools.at(-1)).toEqual({
      name: "runtime_call_endpoint",
      description: "Call an endpoint",
      inputSchema: { type: "object" },
    });

    const called = await client.request("tools/call", {
      name: "runtime_call_endpoint",
      arguments: { service: "commerce" },
    });
    expect(JSON.parse(textOf(called))).toEqual({
      name: "call_endpoint",
      arguments: { service: "commerce" },
    });

    // No alias: the old engine-named prefix is an unknown tool, and nothing reaches the engine.
    handle.mockClear();
    await expect(
      client.request("tools/call", { name: "encore_call_endpoint", arguments: {} }),
    ).rejects.toMatchObject({ code: -32_602, message: "Unknown tool: encore_call_endpoint" });
    expect(handle).not.toHaveBeenCalled();

    disconnect();
    await served;
    await expect(engine.closed).resolves.toBeUndefined();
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

    const { client, served, disconnect } = start(vi.fn<StackraRunner>(), encore);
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

  it("serves command tools with their own schema and handler, replacing a built-in of the same name", async () => {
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
    const { client, served, disconnect } = start(run, null, [doctor]);

    const { tools } = (await client.request("tools/list")) as {
      tools: { name: string; description: string; annotations: unknown }[];
    };
    expect(tools.filter((tool) => tool.name === "validate")).toEqual([
      expect.objectContaining({
        description: "Check the machine",
        annotations: { readOnlyHint: true },
      }),
    ]);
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
    // The tool list decides how the tests run: no `test` tool here, so `verify`.
    expect(guidelines.contents[0]?.text).toContain("the tests with the `verify` tool");

    const manifest = (await client.request("resources/read", {
      uri: "stackra://manifest/commerce",
    })) as { contents: { text: string }[] };
    expect(JSON.parse(manifest.contents[0]?.text ?? "")).toMatchObject({
      member: "commerce",
      actions: [{ key: "orders.order.cancel@1" }],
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
    const { client, served, disconnect } = start(vi.fn<StackraRunner>(), null, [test]);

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
    const { client, served, disconnect } = start(vi.fn<StackraRunner>(), null, [], null);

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
    const { client, served, disconnect } = start(vi.fn<StackraRunner>(), null, [], null);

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
    const { client, served, disconnect } = start(vi.fn<StackraRunner>(), null, [], null);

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
    const { client, served, disconnect } = start(vi.fn<StackraRunner>(), engine, [], null);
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

    const { client, served } = start(
      vi.fn<StackraRunner>(),
      engine,
      [],
      undefined,
      controller.signal,
    );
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
    await vi.waitFor(() => expect(run).toHaveBeenCalledWith(["validate"]));
    controller.abort("SIGTERM");

    await expect(served).resolves.toBeUndefined();
  });

  it("does not wait for a client when its signal is already aborted", async () => {
    const controller = new AbortController();
    controller.abort("SIGTERM");

    const { served } = start(vi.fn<StackraRunner>(), null, [], undefined, controller.signal);

    await expect(served).resolves.toBeUndefined();
  });
});
