/**
 * Stackra file contract:
 * Purpose: `openApiOf`, the projection of a member's manifest to its `openapi.json`: OpenAPI 3.1 with one operation
 *          per action or query that has an endpoint (path parameters from `:name` segments, query parameters for a
 *          GET, an object one as JSON text the way the client sends it, the input as the JSON body otherwise, the
 *          output, `text/event-stream` for a stream action, or 204, and one `application/problem+json` response per
 *          kind status: 400, 401, 402, 403, 404, 409, 412, 429, 500 and 503), the manifest's shapes as components
 *          with the RFC 9457 `StackraProblem` schema beside them, and `x-stackra-*` extensions for the key,
 *          permission, risk, idempotency, cache and refusal codes; a `@Deprecated` action is `deprecated: true` with
 *          `x-stackra-sunset` and `x-stackra-replacement` (STA-2836).
 * Boundary: pure and deterministic: paths and operations follow the manifest's order, so projecting the committed
 *           manifest reproduces the committed `openapi.json` byte for byte. Never a source for clients (ADR 0158).
 *           The refusal responses, their titles and the problem schema's enums are read from `problemTable()` of
 *           `@stackra/errors` (the one error table), never written here (ADR 0232 amendment of 2026-12-09).
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decision 10: openapi.json beside the manifest); ADR 0158; ADR 0140 (the error
 *                     envelope and statuses); ADR 0082 (an anonymous-callable call is public; STA-2025); ADR 0131
 *                     (decision 4: deprecations); ADR 0260 (decision 4, amendment of 2026-11-30: a read's filters
 *                     object travels as one JSON query field); ADR 0232 (amendment of 2026-12-09: problem details,
 *                     per-status responses).
 */
import { Enum } from "@stackra/contracts";
import type { Json, StackraManifest } from "@stackra/contracts";
import { ErrorKind, PROBLEM_CONTENT_TYPE, PROBLEM_DOCS, problemTable } from "@stackra/errors";
import { pascalCase } from "@stackra/support";

import { GENERATED_NOTICE } from "#core/constants/generated-notice.constant";
import { toolName } from "#core/functions/tool-name.function";
import type { OpenApiDocument } from "#core/types/open-api-document.type";

/** A JSON object under construction. */
type JsonObject = { [key: string]: Json };

/** Whether a JSON value is an object. */
function isObject(value: unknown): value is JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Rewrites manifest `$ref`s (`#/schemas/x`) to component references (`#/components/schemas/x`). */
function rehome(value: unknown): Json {
  if (Array.isArray(value)) return value.map(rehome);
  if (!isObject(value)) return (value ?? null) as Json;
  return Object.fromEntries(
    Object.entries(value).map(([key, item]) => [
      key,
      key === "$ref" && typeof item === "string" && item.startsWith("#/schemas/")
        ? `#/components/schemas/${item.slice("#/schemas/".length)}`
        : rehome(item),
    ]),
  );
}

/** The component name of the RFC 9457 problem schema; prefixed, so no manifest shape can take it. */
const PROBLEM_SCHEMA = "StackraProblem";

/** The rows of the ten kinds in the one error table (the transport codes share the kinds' statuses or are 4xx). */
const KIND_ROWS = problemTable().filter((row) => row.code === row.kind);

/** The RFC 9457 problem details every refusal answers with: the standard members plus the ADR 0140 envelope. */
const PROBLEM: JsonObject = {
  type: "object",
  description:
    "RFC 9457 problem details of a refused call. `code`, `kind`, `category`, `retryable` and `correlationId` are " +
    "extension members; branch on `kind` or `category` and `retryable`, never on `title` or `detail`.",
  required: ["type", "title", "status", "code", "kind", "category", "retryable"],
  properties: {
    type: {
      type: "string",
      format: "uri",
      description: `The docs link of the code: ${PROBLEM_DOCS}#<code>.`,
    },
    title: { type: "string", description: "The kind's fixed short summary." },
    status: { type: "integer", description: "The HTTP status of the answer." },
    detail: { type: "string" },
    instance: { type: "string", description: "The request path the refusal answered." },
    code: { type: "string", description: "The snake_case refusal code." },
    kind: { type: "string", enum: Enum.values(ErrorKind) },
    category: {
      type: "string",
      enum: [...new Set(Enum.values(ErrorKind).map((kind) => Enum.meta(ErrorKind, kind).category))],
    },
    retryable: { type: "boolean" },
    details: { type: "object" },
    fieldErrors: { type: "object", additionalProperties: { type: "string" } },
    correlationId: {
      type: "string",
      description: "The call's id, also in the `x-request-id` header.",
    },
    action: { type: "string" },
  },
};

/** One shared response per kind (`NotFound`, …), its status's description the kind's title. */
const PROBLEM_RESPONSES: Record<string, Json> = Object.fromEntries(
  KIND_ROWS.map((row) => [
    pascalCase(row.kind),
    {
      description: `${row.title}: a refusal of kind \`${row.kind}\`.`,
      content: {
        [PROBLEM_CONTENT_TYPE]: { schema: { $ref: `#/components/schemas/${PROBLEM_SCHEMA}` } },
      },
    },
  ]),
);

/** The refusal responses of every operation, keyed by status. */
const REFUSALS: Record<string, Json> = Object.fromEntries(
  KIND_ROWS.map((row) => [
    String(row.status),
    { $ref: `#/components/responses/${pascalCase(row.kind)}` },
  ]),
);

/**
 * The `openapi.json` of `manifest`.
 *
 * @param manifest - a member's manifest.
 * @example
 * openApiOf(manifest).paths["/orders/{orderId}/cancel"]?.["put"];
 */
export function openApiOf(manifest: StackraManifest): OpenApiDocument {
  const schemas = isObject(manifest.schemas) ? manifest.schemas : {};
  const resolve = (node: unknown): JsonObject | undefined => {
    if (!isObject(node)) return undefined;
    const target = node["$ref"];
    if (typeof target !== "string" || !target.startsWith("#/schemas/")) return node;
    const found = schemas[target.slice("#/schemas/".length)];
    return isObject(found) ? found : undefined;
  };
  const paths: Record<string, Record<string, Json>> = {};
  for (const action of manifest.actions ?? []) {
    const endpoint = action["endpoint"];
    if (
      !isObject(endpoint) ||
      typeof endpoint["method"] !== "string" ||
      typeof endpoint["path"] !== "string"
    )
      continue;
    const method = endpoint["method"].toLowerCase();
    const path = endpoint["path"].replaceAll(/:(\w+)/g, "{$1}");
    const pathParameters = [...endpoint["path"].matchAll(/:(\w+)/g)].map((match) => match[1] ?? "");
    const input = resolve(action["input"]);
    const properties = isObject(input?.["properties"]) ? input["properties"] : {};
    const required = Array.isArray(input?.["required"]) ? input["required"].map(String) : [];
    const parameters: Json[] = pathParameters.map((name) => ({
      name,
      in: "path",
      required: true,
      schema: rehome(properties[name] ?? { type: "string" }),
    }));
    if (method === "get")
      for (const [name, schema] of Object.entries(properties))
        if (!pathParameters.includes(name))
          parameters.push({
            name,
            in: "query",
            required: required.includes(name),
            // An object travels as one JSON field (`filters={"from":"..."}`), which httpCall writes and the server
            // reads back; OpenAPI's `content` says so, where `schema` would mean exploded `from=...` fields.
            ...(resolve(schema)?.["type"] === "object"
              ? { content: { "application/json": { schema: rehome(schema) } } }
              : { schema: rehome(schema) }),
          });
    const operation: JsonObject = {
      operationId: toolName(action.key),
      summary: action.class,
      tags: [action.module],
      "x-stackra-action": action.key,
      "x-stackra-permission": action.permission,
      "x-stackra-risk": action.risk,
    };
    for (const option of ["idempotency", "cache"] as const)
      if (action[option] !== undefined) operation[`x-stackra-${option}`] = rehome(action[option]);
    if (Array.isArray(action["refusals"]))
      operation["x-stackra-refusals"] = action["refusals"].map(String);
    if (action["anonymous"] === true) operation["security"] = [];
    // `@Deprecated` on the action: OpenAPI's own flag, and the sunset and replacement a client reads (STA-2836).
    const deprecated = action["deprecated"];
    if (isObject(deprecated) && typeof deprecated["sunset"] === "string") {
      operation["deprecated"] = true;
      operation["x-stackra-sunset"] = deprecated["sunset"];
      if (typeof deprecated["replacement"] === "string")
        operation["x-stackra-replacement"] = deprecated["replacement"];
    }
    if (parameters.length > 0) operation["parameters"] = parameters;
    if (method !== "get" && action["input"] !== undefined)
      operation["requestBody"] = {
        required: true,
        content: { "application/json": { schema: rehome(action["input"]) } },
      };
    operation["responses"] = {
      ...(action["stream"] === true
        ? {
            "200": {
              description:
                "Server-sent events: one JSON chunk per `data:` event (the AI SDK UI message stream), then `data: [DONE]`",
              content: { "text/event-stream": { schema: { type: "string" } } },
            },
          }
        : action["output"] !== undefined
          ? {
              "200": {
                description: "OK",
                content: { "application/json": { schema: rehome(action["output"]) } },
              },
            }
          : { "204": { description: "No Content" } }),
      ...REFUSALS,
    };
    paths[path] = { ...paths[path], [method]: operation };
  }
  return {
    $comment: `${GENERATED_NOTICE}; the projection of stackra.manifest.json (ADR 0158)`,
    openapi: "3.1.0",
    info: {
      title: manifest.package,
      version: manifest.version,
      "x-stackra-member": manifest.member,
    },
    paths,
    components: {
      schemas: {
        ...Object.fromEntries(
          Object.entries(schemas).map(([name, schema]) => [name, rehome(schema)]),
        ),
        [PROBLEM_SCHEMA]: PROBLEM,
      },
      responses: PROBLEM_RESPONSES,
    },
  };
}
