/**
 * Stackra file contract:
 * Purpose: `LOCAL_TOOLS`, the tools the local `stackra mcp` server offers besides the proxied Encore ones: `manifest`
 *          reads the committed manifests (actions, events, routes, permissions, settings); `ui_search` and
 *          `ui_describe` read the component catalogue @stackra/ui ships, offline (STA-3297); and `new`, `gen`,
 *          `validate` and `verify` run the CLI command of the same name, so a write passes the CLI's gates.
 * Boundary: data only; each `input` is the zod schema that checks the call and, as JSON Schema, the tool's
 *           `inputSchema`. `serveLocalMcp` dispatches them.
 * Runtime: node
 * Governing contract: ADR 0282 (decision 5: local mode); ADR 0521 decision 11 and STA-3297 (the UI catalogue tools).
 */
import { z } from "zod";

/** A kind or member name the CLI accepts; never a flag. */
const WORD = z.string().regex(/^[a-z][a-z0-9-]*$/, "A lower-case kebab-case word");

/** A platform of @stackra/ui. */
const PLATFORM = z.enum(["react", "native"]);

/** Every local tool, by name. */
export const LOCAL_TOOLS = {
  manifest: {
    description:
      "Read the committed stackra.manifest.json of every member (actions, events, routes, permissions, settings, " +
      "models, errors). Filter by member key and narrow to one top-level section.",
    readOnly: true,
    input: z.strictObject({
      member: z.string().optional().describe("A member key, such as `commerce`"),
      section: z.string().optional().describe("A top-level manifest section, such as `actions`"),
    }),
  },
  ui_search: {
    description:
      "Search the @stackra/ui component catalogue (offline, from the installed package) by name, part or what the " +
      "component should do, such as `busy button` or `approve a tool call`. Returns each hit's name, title, " +
      "description, platforms, parts and import line; open one with ui_describe.",
    readOnly: true,
    input: z.strictObject({
      query: z
        .string()
        .min(1)
        .describe("Free text: a component or part name, or what it should do"),
      platform: PLATFORM.optional().describe("Only components that ship on this platform"),
      category: z
        .string()
        .optional()
        .describe("Only one showcase category, such as `charts` or `inputs_and_forms`"),
      limit: z.number().int().min(1).max(50).optional().describe("The most hits; 10 by default"),
    }),
  },
  ui_describe: {
    description:
      "Describe one @stackra/ui component from the installed package's catalogue (offline): its import line, parts, " +
      "guidance and API per platform, every prop with its type, default, required flag, description, the HeroUI " +
      "prop it replaces and any deprecation. Name it by export (`Button`), part (`Dropdown.Item`), slug or key. " +
      "A long record comes back as an outline of part and prop names; narrow it with platform, parts or section.",
    readOnly: true,
    input: z.strictObject({
      name: z
        .string()
        .min(1)
        .max(200)
        .describe("An export, part, slug or key, such as `ApprovalCard` or `free/button`"),
      platform: PLATFORM.optional().describe("Keep only this platform's API"),
      parts: z
        .array(z.string().min(1).max(200))
        .max(50)
        .optional()
        .describe('Keep only these parts of the API, such as ["Sidebar", "Sidebar.Menu"]'),
      section: z
        .enum(["summary", "guidance", "api"])
        .optional()
        .describe(
          "`summary` (no guidance or API), `guidance` (no API) or `api` (import lines and API only)",
        ),
    }),
  },
  new: {
    description:
      "Create a member or a kind with `stackra new <kind> <name> [flags]` (service, app, package, module, action, …).",
    readOnly: false,
    input: z.strictObject({
      kind: WORD.describe("What to create, such as `service` or `action`"),
      name: WORD.describe("Its kebab-case name"),
      flags: z
        .array(z.string())
        .optional()
        .describe('Further CLI flags, such as ["--category", "data"]'),
    }),
  },
  gen: {
    description: "Run `stackra gen`; with `check`, fail on drift instead of writing.",
    readOnly: false,
    input: z.strictObject({ check: z.boolean().optional() }),
  },
  validate: {
    description: "Run `stackra validate`, the repository rules, and return its findings.",
    readOnly: true,
    input: z.strictObject({}),
  },
  verify: {
    description:
      "Run `stackra verify`, the full gate (format, lint, typecheck, test, build, validate), and return its output.",
    readOnly: false,
    input: z.strictObject({}),
  },
};
