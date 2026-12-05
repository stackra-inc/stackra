/**
 * Stackra file contract:
 * Purpose: `LOCAL_TOOLS`, the tools the local `stackra mcp` server offers besides the proxied Encore ones: `manifest`
 *          reads the committed manifests (actions, events, routes, permissions, settings), `refusal_explain` explains
 *          a gen refusal code from the published catalogue (STA-3294), `new`, `gen`, `validate` and `verify` run
 *          the CLI command of the same name, so a write passes the CLI's gates, and `generate_module`,
 *          `generate_model`, `generate_action` and `generate_query` write one module, model, action or query into a
 *          service member and run gen over it (the same generators as `stackra make <kind>`).
 * Boundary: data only; each `input` is the zod schema that checks the call and, as JSON Schema, the tool's
 *           `inputSchema`. `serveLocalMcp` dispatches them.
 * Runtime: node
 * Governing contract: ADR 0282 (decision 5: local mode); STA-3294 question 8 (the published refusal catalogue) and
 *                     question 7 (real generators).
 */
import { z } from "zod";

import { GENERATOR_INPUTS } from "#node/constants/generator-inputs.constant";
import { REFUSAL_CODE_LIMIT } from "#node/constants/refusal-code-limit.constant";

/** A kind or member name the CLI accepts; never a flag. */
const WORD = z.string().regex(/^[a-z][a-z0-9-]*$/, "A lower-case kebab-case word");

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
  // Read-only and offline: it answers from the catalogue the CLI passes in, never from the network or a run.
  refusal_explain: {
    description:
      "Explain a `stackra gen` refusal or warning code from the published catalogue: its summary, severity, phase, " +
      "cause, fix and docs link. Without a code, list every code with its summary.",
    readOnly: true,
    input: z.strictObject({
      code: z
        .string()
        .max(REFUSAL_CODE_LIMIT)
        .optional()
        .describe("A snake_case code as gen prints it, such as `identity_collision`"),
    }),
  },
  new: {
    description:
      "Create a member with `stackra new <kind> <name> [flags]` (service, package, seed-pack, app:console, …); " +
      "for a module, model, action or query inside a service, use the generate_* tools.",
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
  // The generators write only new files inside one service member, never through a link, then run gen over it;
  // `dryRun` returns the plan and diffs and writes nothing.
  generate_module: {
    description:
      "Create a module in a service: the folder src/modules/<name>/ with its README (gen derives the module from " +
      "the folder). Refuses an unknown member or an existing module; `dryRun` shows the plan and writes nothing. " +
      "Then runs `stackra gen` for the member and explains any refusal.",
    readOnly: false,
    input: GENERATOR_INPUTS.module,
  },
  generate_model: {
    description:
      "Create a model and its create-table migration in a service module: a PascalCase class, a public id " +
      "prefix, tenant-owned (the default; `tenancy: false` for global by design) and typed fields. Refuses " +
      "existing files, bad names and a missing module unless `createModule`; `dryRun` shows the plan and diffs. " +
      "Then runs `stackra gen` for the member and explains any refusal.",
    readOnly: false,
    input: GENERATOR_INPUTS.model,
  },
  generate_action: {
    description:
      "Create an action (a write) for the key `<resource>.<verb>` in a service module: the action class, its input " +
      "and output shapes and, when missing, the resource's permissions class. `dryRun` shows the plan and diffs. " +
      "Then runs `stackra gen` for the member and explains any refusal.",
    readOnly: false,
    input: GENERATOR_INPUTS.action,
  },
  generate_query: {
    description:
      "Create a query (a read) for the key `<resource>.<verb>` in a service module: the query class, its input and " +
      "output shapes and, when missing, the resource's permissions class. `dryRun` shows the plan and diffs. Then " +
      "runs `stackra gen` for the member and explains any refusal.",
    readOnly: false,
    input: GENERATOR_INPUTS.query,
  },
};
