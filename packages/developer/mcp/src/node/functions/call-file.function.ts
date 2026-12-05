/**
 * Stackra file contract:
 * Purpose: `callFile(call)`, the `actions/<verb>-<resource>.action.ts` or `queries/<verb>-<resource>.query.ts` the
 *          action and query generators write: a class extending `Action({ key, actors, idempotency })` or
 *          `Query({ key, actors })` whose `handle(input, ctx)` types the input and output shapes gen reads, and whose
 *          body answers an empty output for the author to replace. An action that creates requires an
 *          `Idempotency-Key` and every other action takes one optionally, so `idempotency_missing` never fires; the
 *          callers are a user and an agent, so the route and the MCP tool follow the endpoint convention.
 * Boundary: pure. The key prefix, permission, risk and route are never written: gen derives them from the module and
 *           the key. A `handle` signature too wide for 100 columns is broken one parameter per line, as the
 *           formatter writes it.
 * Runtime: node
 * Governing contract: ADR 0294 (decisions 20 and 21: keys and the endpoint convention; as amended by programming model
 *                     v3.1); ADR 0098 (actions and queries); ADR 0360 (idempotency); STA-3294 question 7.
 */
import { contractHeader } from "#node/functions/contract-header.function";
import { docComment } from "#node/functions/doc-comment.function";
import { importBlock } from "#node/functions/import-block.function";

/** The formatter's line width. */
const WIDTH = 100;

/**
 * The text of an action or query file.
 *
 * @param call - the kind, module folder, class names, written key, identity, route and doc sentence.
 * @example
 * callFile({ kind: "action", folder: "notes", name: "CreateNoteAction", input: "CreateNoteInput", output: "CreateNoteOutput", key: "note.create", identity: "notes.note.create@1", route: "POST /app/notes", doc: "Adds a note." });
 */
export function callFile(call: {
  readonly kind: "action" | "query";
  readonly folder: string;
  readonly name: string;
  readonly input: string;
  readonly output: string;
  readonly inputFile: string;
  readonly outputFile: string;
  readonly key: string;
  readonly identity: string;
  readonly route?: string;
  readonly permission: string;
  readonly doc: string;
}): string {
  const action = call.kind === "action";
  const context = action ? "ActionContext" : "QueryContext";
  const creates = call.key.endsWith(".create");
  const options = [
    `  key: "${call.key}",`,
    "  actors: [ActorKind.User, ActorKind.Agent],",
    ...(action ? [`  idempotency: Idempotency.${creates ? "Required" : "Optional"},`] : []),
  ];
  const signature = `  handle(_input: ${call.input}, _ctx: ${context}): Promise<${call.output}> {`;
  const handle =
    signature.length <= WIDTH
      ? [signature]
      : [
          "  handle(",
          `    _input: ${call.input},`,
          `    _ctx: ${context},`,
          `  ): Promise<${call.output}> {`,
        ];
  return [
    contractHeader({
      purpose:
        `\`${call.name}\`, \`${call.identity}\`: ${call.doc} ` +
        (call.route === undefined
          ? "Its route follows the endpoint convention, and it is an MCP tool."
          : `\`${call.route}\` by the endpoint convention, and an MCP tool.`),
      boundary:
        `${action ? "a write" : "read only"}; its permission is \`${call.permission}\`, derived from the key. ` +
        (action
          ? creates
            ? "A create is not idempotent by itself, so a call without `Idempotency-Key` is refused before anything " +
              "is written. "
            : "A client may send `Idempotency-Key`. "
          : "") +
        "The generated body answers an empty output; write the behaviour in `handle` and fill the output shape.",
      runtime: "node",
      contract:
        "ADR 0294 (as amended by programming model v3.1); ADR 0098" +
        (action ? "; ADR 0360 (idempotency)" : "") +
        "; ADR 0305 (one declaration per file). Written by `stackra make`.",
    }),
    importBlock(
      {
        "@stackra/actions": action
          ? ["Action", "type ActionContext", "Idempotency"]
          : ["Query", "type QueryContext"],
        "@stackra/contracts": ["ActorKind"],
      },
      {
        [`#modules/${call.folder}/schemas/${call.inputFile}`]: [`type ${call.input}`],
        [`#modules/${call.folder}/schemas/${call.outputFile}`]: [call.output],
      },
    ) +
      [
        ...docComment(call.doc, ""),
        `export class ${call.name} extends ${action ? "Action" : "Query"}({`,
        ...options,
        "}) {",
        ...docComment(
          `Answers the ${action ? "action" : "query"}; replace the body with its behaviour.`,
          "  ",
        ),
        ...handle,
        `    return Promise.resolve(${call.output}.create({}));`,
        "  }",
        "}",
        "",
      ].join("\n"),
  ].join("\n");
}
