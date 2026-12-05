/**
 * Stackra file contract:
 * Purpose: unit tests of `serveLocalMcp`: the handshake answers the client's protocol revision; `tools/list` holds the
 *          local tools and the engine's tools as `runtime_<name>` (no alias for the old prefix); `manifest` reads the
 *          committed manifests; `new`, `gen`, `validate` and `verify` run through the given CLI runner (the CLI's
 *          gates), with a failing exit marked as an error; invalid arguments are refused before anything runs; an
 *          engine tool call is forwarded under the engine's own name; the server resolves when the client disconnects;
 *          command tools (STA-1966) are served with their own schema and handler, their `--json` document as the
 *          structured result; `refusal_explain` and the `stackra://refusals` resources serve the refusal catalogue
 *          passed in, offline, and are absent or not found without one (STA-3294); resources (`stackra://guidelines`,
 *          the manifests, the rules and skills) and prompts
 *          (`add-feature`, `fix-gen-drift`, `explain-refusal`) answer over the protocol, with the MCP error codes for
 *          an unknown URI, prompt or argument (STA-2919); the skill set is loaded on the first resource or prompt
 *          request only, once, and a failed load answers -32603 and is retried by the next request; no text the server
 *          serves (tool names and descriptions, every resource, every prompt) names the engine (owner ruling of
 *          2026-12-04).
 * Boundary: test only; in-memory streams, a fake runner, a fake engine tools peer and a throwaway repository in the
 *           OS temp directory. `loadSkillSet` is wrapped in a spy that runs the real loader unless a test overrides it
 *           once.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0282 (decision 5 and enforcement); R-29; STA-2919; STA-3294
 *                     question 8.
 */
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { PassThrough } from "node:stream";

import { AgentDocumentInvalidError, type AgentDocument } from "@stackra/skills";
import { loadSkillSet } from "@stackra/skills/node";
import { afterEach, beforeEach, describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { MCP_PROTOCOL_VERSIONS } from "#node/constants/mcp-protocol-versions.constant";
import { connectMcp } from "#node/functions/connect-mcp.function";
import { serveLocalMcp } from "#node/functions/serve-local-mcp.function";
import type { LocalRefusal } from "#node/types/local-refusal.type";
import type { LocalTool } from "#node/types/local-tool.type";
import type { McpPeer } from "#node/types/mcp-peer.type";
import type { ServeLocalMcpOptions } from "#node/types/serve-local-mcp-options.type";
import type { StackraRunner } from "#node/types/stackra-runner.type";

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

/** One refusal catalogue row, as `@stackra/cli` passes gen's catalogue in. */
const REFUSAL: LocalRefusal = {
  code: "identity_collision",
  summary: "Two declarations derive the same identity.",
  cause: "Two classes of the member resolve to one identity.",
  fix: "Rename one of the classes.",
  docs: "https://docs.stackra.figentra.com/build/refusals#identity_collision",
  phase: "manifest",
  severity: "refusal",
};

/**
 * A started server and its client; `encore` is the upstream peer or `null`, `skills` `null` keeps the default, and
 * `refusals` is the refusal catalogue passed in (none by default); `more` adds options (the generators' `gen` and
 * `tableName`).
 */
function start(
  run: StackraRunner,
  encore: McpPeer | null = null,
  tools: readonly LocalTool[] = [],
  skills: readonly AgentDocument[] | null = SKILLS,
  refusals: readonly LocalRefusal[] = [],
  more: Partial<ServeLocalMcpOptions> = {},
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
    refusals,
    ...(skills === null ? {} : { skills }),
    ...more,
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
/** Gen's table naming, reduced to the plain plural the test's names take. */
const tableName = (module: string, name: string): string => `${module}.${name.toLowerCase()}s`;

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
      "refusal_explain",
      "new",
      "gen",
      "validate",
      "verify",
      "generate_module",
      "generate_model",
      "generate_action",
      "generate_query",
    ]);
    expect(tools[2]?.inputSchema).toMatchObject({ type: "object", required: ["kind", "name"] });

    await expect(client.request("completion/complete")).rejects.toMatchObject({ code: -32_601 });
    disconnect();
    await expect(served).resolves.toBeUndefined();
  });

  it("serves the generators: writes into the member, runs the given gen and answers the result", async () => {
    const service = join(root, "services", "desk");
    mkdirSync(service, { recursive: true });
    writeFileSync(join(service, "stackra.config.ts"), "export default defineService({});\n");
    writeFileSync(join(service, "package.json"), '{ "dependencies": { "@stackra/tenancy": "1" } }');
    mkdirSync(join(service, "src", "modules", "notes"), { recursive: true });
    const gen = vi.fn(() => Promise.resolve({ exitCode: 0, output: "clean\n" }));
    const { client, disconnect } = start(vi.fn<StackraRunner>(), null, [], SKILLS, [], {
      gen,
      tableName,
    });

    const made = (await client.request("tools/call", {
      name: "generate_model",
      arguments: { member: "desk", module: "notes", name: "Note", prefix: "not" },
    })) as { isError: boolean; structuredContent: { ok: boolean; files: { path: string }[] } };
    expect(made.isError).toBe(false);
    expect(made.structuredContent.files.map((file) => file.path)).toEqual([
      "src/modules/notes/models/note.model.ts",
      "src/modules/notes/database/migrations/0001-create-notes.migration.ts",
    ]);
    expect(textOf(made)).toContain("generate_model desk: written, gen passed");
    expect(gen).toHaveBeenCalledWith(realpathSync(service));

    // A refusal is a tool result marked as an error, never a protocol error, and runs no gen.
    const again = (await client.request("tools/call", {
      name: "generate_model",
      arguments: { member: "desk", module: "notes", name: "Note", prefix: "not" },
    })) as { isError: boolean; structuredContent: { refusal: { code: string } } };
    expect(again.isError).toBe(true);
    expect(again.structuredContent.refusal.code).toBe("file_exists");
    const bad = (await client.request("tools/call", {
      name: "generate_query",
      arguments: { member: "desk", module: "notes", key: "Note.Get" },
    })) as { isError: boolean; structuredContent: { refusal: { code: string } } };
    expect(bad.structuredContent.refusal.code).toBe("invalid_input");
    const dry = (await client.request("tools/call", {
      name: "generate_action",
      arguments: { member: "desk", module: "notes", key: "note.create", dryRun: true },
    })) as { structuredContent: { files: { diff?: string }[] } };
    expect(dry.structuredContent.files[0]?.diff).toContain("--- /dev/null");
    const module = (await client.request("tools/call", {
      name: "generate_module",
      arguments: { member: "desk", name: "tags", description: "Tags." },
    })) as { isError: boolean };
    expect(module.isError).toBe(false);
    expect(gen).toHaveBeenCalledTimes(2);
    disconnect();
  });

  it("refuses a model without gen's table naming", async () => {
    const service = join(root, "services", "desk");
    mkdirSync(service, { recursive: true });
    writeFileSync(join(service, "stackra.config.ts"), "export default defineService({});\n");
    writeFileSync(join(service, "package.json"), "{}");
    const { client, disconnect } = start(vi.fn<StackraRunner>());
    const made = (await client.request("tools/call", {
      name: "generate_model",
      arguments: { member: "desk", module: "notes", name: "Note", prefix: "not" },
    })) as { structuredContent: { refusal: { code: string } } };
    expect(made.structuredContent.refusal.code).toBe("table_name_unavailable");
    disconnect();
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
      "stackra://refusals/{code}",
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
  it("explains a refusal code and serves the catalogue as resources, offline and read-only", async () => {
    const run = vi.fn<StackraRunner>();
    const { client, disconnect } = start(run, null, [], SKILLS, [REFUSAL]);

    const { tools } = (await client.request("tools/list")) as {
      tools: { name: string; annotations: { readOnlyHint: boolean } }[];
    };
    expect(tools.find((tool) => tool.name === "refusal_explain")?.annotations).toEqual({
      readOnlyHint: true,
    });
    const explained = await client.request("tools/call", {
      name: "refusal_explain",
      arguments: { code: "identity_collision" },
    });
    expect(explained).toMatchObject({ isError: false });
    expect(textOf(explained)).toContain("- Fix: Rename one of the classes.");
    const unknown = await client.request("tools/call", {
      name: "refusal_explain",
      arguments: { code: "identity_lost" },
    });
    expect(unknown).toMatchObject({ isError: true });
    await expect(
      client.request("tools/call", { name: "refusal_explain", arguments: { code: 7 } }),
    ).rejects.toMatchObject({ code: -32_602 });
    await expect(
      client.request("tools/call", {
        name: "refusal_explain",
        arguments: { code: "a".repeat(65) },
      }),
    ).rejects.toMatchObject({ code: -32_602 });

    const { resources } = (await client.request("resources/list")) as {
      resources: { uri: string }[];
    };
    expect(resources.map((resource) => resource.uri)).toContain("stackra://refusals");
    const all = (await client.request("resources/read", { uri: "stackra://refusals" })) as {
      contents: { text: string }[];
    };
    // The list is a compact index; the details are read per code.
    expect(JSON.parse(all.contents[0]?.text ?? "")).toEqual([
      { code: REFUSAL.code, summary: REFUSAL.summary },
    ]);
    expect(all.contents[0]?.text).not.toContain("\n");
    const one = (await client.request("resources/read", {
      uri: "stackra://refusals/identity_collision",
    })) as { contents: { text: string }[] };
    expect(JSON.parse(one.contents[0]?.text ?? "")).toEqual(REFUSAL);
    // Normalised as the tool normalises it: case and an encoded space do not matter.
    const normalised = (await client.request("resources/read", {
      uri: "stackra://refusals/%20Identity_Collision",
    })) as { contents: { text: string }[] };
    expect(JSON.parse(normalised.contents[0]?.text ?? "")).toEqual(REFUSAL);
    await expect(
      client.request("resources/read", { uri: "stackra://refusals/identity_lost" }),
    ).rejects.toMatchObject({ code: -32_002 });

    // Nothing ran: the answers came from the catalogue in memory.
    expect(run).not.toHaveBeenCalled();
    disconnect();
  });

  it("lists no catalogue and refuses its URIs when none was passed in", async () => {
    const { client, disconnect } = start(vi.fn<StackraRunner>());

    const explained = await client.request("tools/call", {
      name: "refusal_explain",
      arguments: { code: "identity_collision" },
    });
    expect(explained).toMatchObject({ isError: true });
    const { resources } = (await client.request("resources/list")) as {
      resources: { uri: string }[];
    };
    expect(resources.map((resource) => resource.uri)).not.toContain("stackra://refusals");
    await expect(
      client.request("resources/read", { uri: "stackra://refusals" }),
    ).rejects.toMatchObject({ code: -32_002 });
    disconnect();
  });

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
});
