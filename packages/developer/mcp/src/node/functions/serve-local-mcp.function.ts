/**
 * Stackra file contract:
 * Purpose: `serveLocalMcp(options)`, the local developer MCP behind `stackra mcp`: answers `initialize`, `ping`,
 *          `tools/list` and `tools/call` over stdio. Its tools are commands declared `tool`, served through `toolsOf`
 *          with their own schema, hints and handler: its own `DEV_TOOL_COMMANDS` (app facts, manifests, routes, and the
 *          CLI's new, gen, validate, check, verify, test, typecheck and lint with structured results), then the host's
 *          tools (one with a built-in's name replaces it; `@stackra/cli` passes `doctor`, `explain`, `ls` and the
 *          database inspections `db_schema`, `db_query` and `db_migrations_status`), then the seven `DESIGN_TOOLS`
 *          (`design_*`, read from the installed `@stackra/ui` and `@stackra/tokens` and the `stackra-ui` skill through
 *          the `design` sources, STA-3660), then every tool of the engine's local tools server, proxied as
 *          `runtime_<name>` (the engine's own name after the prefix) across every `tools/list` page, with the
 *          `ENCORE_TOOL_NOTES` note before its description (the engine's `query_database` points to `db_query`,
 *          STA-2906). The `new` tool lists exactly the kinds the host passes as `newKinds` (STA-3659). Each tool is
 *          listed with its MCP hints (read-only, destructive, idempotent). Every call of a command tool (its own and
 *          the host's) answers `structuredContent` `{ ok, diagnostics, data?, error? }` (`toolResult`): one
 *          `Diagnostic` list, each code linked to its `stackra explain` docs (`explainDocs`) through the same runner;
 *          the design tools keep the stackra-design kit's own result shapes. It also answers `resources/list`,
 *          `resources/templates/list` and `resources/read` with `stackra://guidelines`, the manifests and the rules
 *          and skills of `@stackra/skills`; and `prompts/list` and `prompts/get` with the `LOCAL_PROMPTS` recipes
 *          (STA-2919). Resolves when the client disconnects or the `signal` aborts. A client that disconnects by
 *          ending its input (piped requests) still gets an answer to every request it sent (`connectMcp` drains,
 *          STA-3462 R17); an abort stops at once, without waiting for an answer still underway, even while such a
 *          drain runs.
 * Boundary: every write runs through the given `StackraRunner`, the CLI's own commands and gates; this file writes
 *           nothing itself; the design tools only read (`design_check` runs the project's compiler with `--noEmit`,
 *           headless) and read their sources lazily, so a missing package fails only the tool that needs it. A tool
 *           that is not read-only is refused, before it runs, unless the server says it runs
 *           in dev or test (an unset `STACKRA_ENVIRONMENT` refuses) and the call names no other (`deployedTarget`). A
 *           tool's input is checked by its command, and a bad input is a tool error the assistant can correct; an
 *           unknown tool is a protocol error. Prompt arguments are checked before anything runs; resources and prompts
 *           only read files. The skill set is loaded on the first resource or prompt request, never by `initialize` or
 *           a tool request, and a failed load is retried by the next request. The hosted mode of ADR 0282 is a
 *           separate deployment, not this server.
 * Runtime: node
 * Governing contract: ADR 0282 (decision 5: local mode; decisions 6 and 7: layer 1 only); R-29 (`stackra mcp` proxies
 *                     the engine's local tools); STA-1966 FR-020; STA-2873; STA-2886 (one Diagnostic contract);
 *                     STA-2919 (resources and prompts); STA-3659 (`newKinds`); STA-3660 (the design tools).
 */
import { toolsOf } from "@stackra/console";
import type { AgentDocument } from "@stackra/skills";
import { loadSkillSet } from "@stackra/skills/node";
import { z } from "zod";

import { DEV_TOOL_COMMANDS } from "#node/constants/dev-tool-commands.constant";
import { ENCORE_TOOL_NOTES } from "#node/constants/encore-tool-notes.constant";
import { LOCAL_PROMPTS } from "#node/constants/local-prompts.constant";
import { LOCAL_RESOURCE_TEMPLATES } from "#node/constants/local-resource-templates.constant";
import { MCP_PROTOCOL_VERSIONS } from "#node/constants/mcp-protocol-versions.constant";
import { DESIGN_TOOLS } from "#node/design/constants/design-tools.constant";
import { callDesignTool } from "#node/design/functions/call-design-tool.function";
import { nodeDesignSources } from "#node/design/functions/node-design-sources.function";
import { McpProtocolError } from "#node/errors/mcp-protocol.error";
import { connectMcp } from "#node/functions/connect-mcp.function";
import { deployedTarget } from "#node/functions/deployed-target.function";
import { devToolContainer } from "#node/functions/dev-tool-container.function";
import { explainDocs } from "#node/functions/explain-docs.function";
import { getLocalPrompt } from "#node/functions/get-local-prompt.function";
import { listLocalResources } from "#node/functions/list-local-resources.function";
import { listUpstreamTools } from "#node/functions/list-upstream-tools.function";
import { openEncoreMcp } from "#node/functions/open-encore-mcp.function";
import { promptArguments } from "#node/functions/prompt-arguments.function";
import { readLocalResource } from "#node/functions/read-local-resource.function";
import { spawnStackra } from "#node/functions/spawn-stackra.function";
import { toolResult } from "#node/functions/tool-result.function";
import type { LocalKnowledge } from "#node/types/local-knowledge.type";
import type { LocalTool } from "#node/types/local-tool.type";
import type { McpHandler } from "#node/types/mcp-handler.type";
import type { ServeLocalMcpOptions } from "#node/types/serve-local-mcp-options.type";
import type { UpstreamTool } from "#node/types/upstream-tool.type";

/**
 * The name prefix of a proxied engine tool: `runtime_<name>` in `tools/list`, forwarded as `<name>`. It names no engine
 * (users and agents see only Stackra), and no old-prefix alias is kept: clients discover tools by name when they
 * connect, so the listed name is the only one a call needs.
 */
const RUNTIME = "runtime_";

/** The MCP hints of a tool: read-only says it all; a writing tool states what it may do (MCP defaults when unsaid). */
const annotationsOf = (tool: LocalTool) =>
  tool.readOnly
    ? { readOnlyHint: true }
    : {
        readOnlyHint: false,
        destructiveHint: tool.destructive ?? true,
        idempotentHint: tool.idempotent ?? false,
      };

/**
 * The JSON Schema of the `new` tool with `kind` listed as an enum of `kinds`: the command holds no copy of the CLI's
 * kinds (STA-3659), so what is listed is what the host passed and what `NewToolCommand` accepts. No kinds keep the schema.
 */
const withKinds = (
  schema: Readonly<Record<string, unknown>>,
  kinds: readonly string[],
): Readonly<Record<string, unknown>> => {
  const properties = schema["properties"] as Record<string, Record<string, unknown>> | undefined;
  const kind = properties?.["kind"];
  if (kinds.length === 0 || properties === undefined || kind === undefined) return schema;
  return {
    ...schema,
    properties: { ...properties, kind: { ...kind, enum: [...new Set(kinds)] } },
  };
};

/** The tool result refusing a write on a deployed or unnamed target: one `deployed_target` diagnostic. */
const refusal = (name: string, reason: string) =>
  toolResult(
    name,
    {
      ok: false,
      error: {
        code: "deployed_target",
        message: `${name} writes, and ${reason}: the local developer MCP only writes in dev or test`,
        fix:
          "run it from a local checkout through `stackra mcp` or `stackra dev` (they set STACKRA_ENVIRONMENT=dev), " +
          "or through the deploy path for that environment",
      },
    },
    1,
  );

/**
 * Serves the local MCP until the client disconnects or the signal aborts.
 *
 * @param options - the version, and optionally the root, streams, CLI runner, engine tools connection, host tools,
 *   kinds of `stackra new`, design sources, environment, agent documents and the abort signal that stops it.
 * @example
 * // in @stackra/cli, `stackra mcp`:
 * await serveLocalMcp({ version: CLI_VERSION, run: (args, at) => commands.run(args, at) });
 */
export async function serveLocalMcp(options: ServeLocalMcpOptions): Promise<void> {
  const root = options.root ?? process.cwd();
  const env = options.env ?? process.env;
  const newKinds = options.newKinds ?? [];
  const run = options.run ?? spawnStackra(root);
  const docs = explainDocs(run);
  const upstream =
    options.encore === undefined
      ? openEncoreMcp(root, options.version)
      : Promise.resolve(options.encore);
  const upstreamTools: Promise<UpstreamTool[]> = upstream
    .then(async (peer) => (peer ? listUpstreamTools(peer) : []))
    .catch(() => []);

  const builtIn = toolsOf(
    {
      name: "stackra",
      version: options.version,
      commands: DEV_TOOL_COMMANDS,
      container: () => devToolContainer(run, env, newKinds),
    },
    { cwd: root, env },
  );
  // A host tool with a built-in's name takes its place in the list.
  const tools = new Map<string, LocalTool>(
    [...builtIn, ...(options.tools ?? [])].map((tool) => [tool.name, tool]),
  );
  // The design tools read through the `design` sources (the file-system driver by default, rooted where the server
  // is); `null` serves none. A host tool of the same name replaces a design tool, as it does a built-in one.
  const design =
    options.design === null ? null : (options.design ?? nodeDesignSources({ cwd: root }));
  const designTools = new Map(
    (design === null ? [] : DESIGN_TOOLS)
      .filter((tool) => !tools.has(tool.name))
      .map((tool) => [tool.name, tool]),
  );

  // The resources and prompts read the open conventions of @stackra/skills, loaded once on first use: `initialize`
  // and the tools never pay for the read. `??=` assigns only after `loadSkillSet()` returns, so a load that throws
  // (an invalid shipped document) leaves `documents` unset and the next resource or prompt request tries again.
  let documents: readonly AgentDocument[] | undefined = options.skills;
  const toolNames: ReadonlySet<string> = new Set([...tools.keys(), ...designTools.keys()]);
  const knowledge = (): LocalKnowledge => {
    documents ??= loadSkillSet();
    return { root, documents, tools: toolNames };
  };

  const callTool = async (params: unknown): Promise<unknown> => {
    const { name, arguments: args } = (params ?? {}) as { name?: unknown; arguments?: unknown };
    if (typeof name !== "string")
      throw new McpProtocolError(-32_602, "tools/call needs a tool name");
    const fromDesign = designTools.get(name);
    if (fromDesign !== undefined && design !== null)
      return callDesignTool(fromDesign, args, design);
    const tool = tools.get(name);
    if (tool !== undefined) {
      const reason = tool.readOnly ? undefined : deployedTarget(env, args);
      if (reason !== undefined) return refusal(name, reason);
      // The command's own --json document, as one diagnostic report; its exit code decides isError.
      const { document, exitCode } = await tool.invoke(args ?? {});
      return toolResult(name, document, exitCode, docs);
    }
    if (name.startsWith(RUNTIME)) {
      const peer = await upstream;
      if (peer === null)
        throw new McpProtocolError(
          -32_602,
          `Unknown tool: ${name} (the engine's local tools server is not running)`,
        );
      const upstreamName = name.slice(RUNTIME.length);
      const listed = (await upstreamTools).find((candidate) => candidate.name === upstreamName);
      // Only an engine tool that says it is read-only skips the deployed-target check.
      const reason =
        listed?.annotations?.readOnlyHint === true ? undefined : deployedTarget(env, args);
      if (reason !== undefined) return refusal(name, reason);
      return peer.request("tools/call", { name: upstreamName, arguments: args ?? {} });
    }
    throw new McpProtocolError(-32_602, `Unknown tool: ${name}`);
  };

  const input = options.input ?? process.stdin;
  // An abort closes the input: that ends the connection like a disconnect and releases standard input, which would
  // otherwise keep the process alive after its signal handler returned.
  const stop = () => input.destroy();
  if (options.signal?.aborted === true) stop();
  else options.signal?.addEventListener("abort", stop, { once: true });
  const handle: McpHandler = async (method, params) => {
    switch (method) {
      case "initialize": {
        const requested = (params as { protocolVersion?: unknown } | undefined)?.protocolVersion;
        return {
          protocolVersion:
            typeof requested === "string" && MCP_PROTOCOL_VERSIONS.includes(requested)
              ? requested
              : MCP_PROTOCOL_VERSIONS[0],
          capabilities: { tools: {}, resources: {}, prompts: {} },
          serverInfo: { name: "stackra", version: options.version },
        };
      }
      case "ping": {
        return {};
      }
      case "tools/list": {
        return {
          tools: [
            ...[...tools.values()].map((tool) => ({
              name: tool.name,
              description: tool.description,
              inputSchema:
                tool.name === "new" ? withKinds(tool.inputSchema, newKinds) : tool.inputSchema,
              annotations: annotationsOf(tool),
            })),
            ...[...designTools.values()].map((tool) => ({
              name: tool.name,
              description: tool.description,
              inputSchema: z.toJSONSchema(tool.input, { io: "input" }),
              annotations: { readOnlyHint: true },
            })),
            ...(await upstreamTools).map((tool) => {
              const note = ENCORE_TOOL_NOTES.get(tool.name);
              return {
                ...tool,
                name: `${RUNTIME}${tool.name}`,
                ...(note === undefined ? {} : { description: `${note}${tool.description ?? ""}` }),
              };
            }),
          ],
        };
      }
      case "tools/call": {
        return callTool(params);
      }
      case "resources/list": {
        return { resources: listLocalResources(knowledge()) };
      }
      case "resources/templates/list": {
        return { resourceTemplates: LOCAL_RESOURCE_TEMPLATES };
      }
      case "resources/read": {
        const uri = (params as { uri?: unknown } | undefined)?.uri;
        if (typeof uri !== "string")
          throw new McpProtocolError(-32_602, "resources/read needs a uri");
        return { contents: [readLocalResource(knowledge(), uri)] };
      }
      case "prompts/list": {
        return {
          prompts: Object.entries(LOCAL_PROMPTS).map(([name, prompt]) => ({
            name,
            title: prompt.title,
            description: prompt.description,
            arguments: promptArguments(prompt.input),
          })),
        };
      }
      case "prompts/get": {
        const { name, arguments: args } = (params ?? {}) as {
          name?: unknown;
          arguments?: unknown;
        };
        if (typeof name !== "string")
          throw new McpProtocolError(-32_602, "prompts/get needs a prompt name");
        return getLocalPrompt(knowledge(), name, args);
      }
      default: {
        if (method.startsWith("notifications/")) return undefined;
        throw new McpProtocolError(-32_601, `Method not found: ${method}`);
      }
    }
  };
  // The signal goes to the connection too: an abort while an ended input still drains its answers closes it at
  // once, where destroying the ended input alone sends no event (STA-3462, R17).
  const peer = connectMcp(input, options.output ?? process.stdout, handle, options.signal);

  await peer.closed;
  options.signal?.removeEventListener("abort", stop);
  (await upstream)?.close();
}
