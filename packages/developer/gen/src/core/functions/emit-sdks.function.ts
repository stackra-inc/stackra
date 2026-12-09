/**
 * Stackra file contract:
 * Purpose: `emitSdks`, the public SDKs of a member from its manifest (ADR 0039 decision 3, ADR 0217 decision 1): for
 *          every action or query marked `public` with an endpoint, one method in a TypeScript client
 *          (`.stackra/sdks/typescript/index.ts`, with the input and output shapes as types), a Python client
 *          (`.stackra/sdks/python/<member>_client.py`, standard library only) and a PHP client
 *          (`.stackra/sdks/php/<Member>Client.php`, no dependency). Each client takes the base URL, a bearer token and
 *          the pinned dated version (`Stackra-Version`, ADR 0118), requests the base URL (any path prefix kept) plus
 *          the endpoint path, sends the input as path, query or JSON body as the endpoint says, sends on every write
 *          the caller's `Idempotency-Key` or one it generates once per call, before the request (ADR 0136 decision 3),
 *          and raises a refusal as its own `ApiError` decoded from the RFC 9457 problem details (or an older
 *          producer's ADR 0140 envelope, or Encore's typed `{ code, message, details }`): status, code, kind,
 *          category, retryable, the docs link (`type`), title and correlation id. A body that is not JSON (a proxy's
 *          HTML 502) never throws a parse error: its kind, title and retry flag come from the status's row of the
 *          one error table, which gen writes into each SDK from `problemTable()` of `@stackra/errors` (`KINDS`),
 *          and its correlation id from the `x-request-id` header.
 * Boundary: pure and deterministic: methods follow the manifest's order, types are sorted by name. Only `public`
 *           entries are published: an action not marked public is never in an SDK, whatever its area. Which languages
 *           a release ships, and the package names and registries, are the release pipeline's settings, never gen's;
 *           gen writes all three and the pipeline picks. Never from `openapi.json` (ADR 0158).
 * Runtime: isomorphic
 * Governing contract: OS ADR 0039 (decisions 2 and 3); ADR 0217 (decision 1); ADR 0118 (dated versions); ADR 0136
 *                     (decision 3: the SDKs generate the idempotency key); ADR 0140 (the refusal envelope); ADR 0158
 *                     (the manifest is the source); ADR 0294 (decision 10); ADR 0232 (amendment of 2026-12-09:
 *                     problem details, one generated table).
 */
import type { Json, StackraManifest } from "@stackra/contracts";
import { PROBLEM_DOCS, problemTable } from "@stackra/errors";
import { camelCase, pascalCase, snakeCase } from "@stackra/support";

import { GENERATED_NOTICE } from "#core/constants/generated-notice.constant";
import { generatedHeader } from "#core/functions/generated-header.function";
import { toolName } from "#core/functions/tool-name.function";
import type { GeneratedFile } from "#core/types/generated-file.type";

/**
 * The ten kinds' rows of the one error table keyed by HTTP status (`{ "404": { kind, category, title, retryable } }`):
 * what an SDK fills a problem in from, and falls back to for a body that carries none.
 */
const KINDS_BY_STATUS = JSON.stringify(
  Object.fromEntries(
    problemTable()
      .filter((row) => row.code === row.kind)
      .map((row) => [
        String(row.status),
        { kind: row.kind, category: row.category, title: row.title, retryable: row.retryable },
      ]),
  ),
);

/** A JSON object. */
type JsonObject = { readonly [key: string]: Json };

/** Whether a JSON value is an object. */
function isObject(value: unknown): value is JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** One published operation, read from a manifest entry. */
interface Operation {
  /** The method name stem, snake_case (`orders_order_cancel`, `orders_order_cancel_v2`). */
  readonly name: string;
  readonly key: string;
  readonly method: string;
  readonly path: string;
  readonly pathParameters: readonly string[];
  readonly input: string | undefined;
  readonly output: string | undefined;
}

/** The schema name a manifest `$ref` points at (`orders.OrderView`). */
function refName(node: unknown): string | undefined {
  const target = isObject(node) ? node["$ref"] : undefined;
  return typeof target === "string" && target.startsWith("#/schemas/")
    ? target.slice("#/schemas/".length)
    : undefined;
}

/**
 * The public operations of `manifest`, in its order.
 *
 * @example
 * publicOperations(manifest).map((operation) => operation.key); // ["orders.order.cancel@1"]
 */
function publicOperations(manifest: StackraManifest): readonly Operation[] {
  const operations: Operation[] = [];
  for (const action of manifest.actions ?? []) {
    const endpoint = action["endpoint"];
    if (
      action["public"] !== true ||
      !isObject(endpoint) ||
      typeof endpoint["method"] !== "string" ||
      typeof endpoint["path"] !== "string"
    )
      continue;
    const version = /@(\d+)$/.exec(action.key)?.[1] ?? "1";
    operations.push({
      name: `${toolName(action.key)}${version === "1" ? "" : `_v${version}`}`,
      key: action.key,
      method: endpoint["method"].toUpperCase(),
      path: endpoint["path"],
      pathParameters: [...endpoint["path"].matchAll(/:(\w+)/g)].map((match) => match[1] ?? ""),
      input: refName(action["input"]),
      output: refName(action["output"]),
    });
  }
  return operations;
}

/** Every schema `roots` reach through `$ref`, sorted. */
function reachable(schemas: JsonObject, roots: readonly (string | undefined)[]): string[] {
  const seen = new Set<string>();
  const visit = (node: unknown): void => {
    if (Array.isArray(node)) {
      for (const item of node) visit(item);
      return;
    }
    if (!isObject(node)) return;
    const name = refName(node);
    if (name !== undefined && !seen.has(name)) {
      seen.add(name);
      visit(schemas[name]);
    }
    for (const value of Object.values(node)) visit(value);
  };
  for (const root of roots) if (root !== undefined) visit({ $ref: `#/schemas/${root}` });
  // oxlint-disable-next-line unicorn/no-array-sort -- sorts an array built here, which nothing else holds; toSorted is ES2023 and the base lib is ES2022
  return [...seen].sort();
}

/** The class name of a schema name (`orders.OrderView` is `OrderView`). */
function short(name: string): string {
  return name.split(".").pop() ?? name;
}

/** The TypeScript type name of each schema: its class name, with the module prefixed only on a clash. */
function typeNames(names: readonly string[]): Map<string, string> {
  const counts = new Map<string, number>();
  for (const name of names) counts.set(short(name), (counts.get(short(name)) ?? 0) + 1);
  return new Map(
    names.map((name) => [
      name,
      (counts.get(short(name)) ?? 0) > 1
        ? `${pascalCase(name.split(".")[0] ?? "")}${short(name)}`
        : short(name),
    ]),
  );
}

/**
 * The TypeScript type of a JSON schema node.
 *
 * @param named - schema name to TypeScript type name.
 */
function tsType(node: unknown, named: ReadonlyMap<string, string>): string {
  if (!isObject(node)) return "unknown";
  const ref = refName(node);
  if (ref !== undefined) return named.get(ref) ?? "unknown";
  for (const union of ["oneOf", "anyOf"] as const) {
    const members = node[union];
    if (Array.isArray(members)) return members.map((member) => tsType(member, named)).join(" | ");
  }
  if (Array.isArray(node["enum"]))
    return node["enum"].map((value) => JSON.stringify(value)).join(" | ");
  const type = node["type"];
  if (Array.isArray(type))
    return type.map((item) => tsType({ ...node, type: item }, named)).join(" | ");
  switch (type) {
    case "string": {
      return "string";
    }
    case "integer":
    case "number": {
      return "number";
    }
    case "boolean": {
      return "boolean";
    }
    case "null": {
      return "null";
    }
    case "array": {
      return `Array<${tsType(node["items"], named)}>`;
    }
    case "object": {
      const properties = isObject(node["properties"]) ? node["properties"] : undefined;
      if (properties === undefined)
        return `Record<string, ${node["additionalProperties"] === undefined ? "unknown" : tsType(node["additionalProperties"], named)}>`;
      const required = Array.isArray(node["required"]) ? node["required"].map(String) : [];
      const fields = Object.entries(properties).map(
        ([field, schema]) =>
          `${JSON.stringify(field)}${required.includes(field) ? "" : "?"}: ${tsType(schema, named)}`,
      );
      return `{ ${fields.join("; ")} }`;
    }
    default: {
      return "unknown";
    }
  }
}

/** The TypeScript SDK. */
function typescriptSdk(
  manifest: StackraManifest,
  operations: readonly Operation[],
  schemas: JsonObject,
): string {
  const names = reachable(
    schemas,
    operations.flatMap((operation) => [operation.input, operation.output]),
  );
  const named = typeNames(names);
  const client = `${pascalCase(manifest.member)}Client`;
  const types = names.map(
    (name) =>
      `/** \`${name}\` */\nexport type ${named.get(name)} = ${tsType(schemas[name], named)};`,
  );
  const methods = operations.map((operation) => {
    const input = operation.input === undefined ? undefined : named.get(operation.input);
    const output = operation.output === undefined ? "void" : named.get(operation.output);
    return [
      `  /** \`${operation.key}\`: ${operation.method} ${operation.path} */`,
      `  ${camelCase(operation.name)}(${input === undefined ? "" : `input: ${input}, `}options: CallOptions = {}): Promise<${output}> {`,
      `    return this.call(${JSON.stringify(operation.method)}, ${JSON.stringify(operation.path)}, ${JSON.stringify(operation.pathParameters)}, ${input === undefined ? "{}" : "input"}, options) as Promise<${output}>;`,
      "  }",
    ].join("\n");
  });
  const header = generatedHeader({
    from: "stackra.manifest.json (the actions marked public)",
    purpose: `the TypeScript SDK of ${manifest.package}: one method per public action, with its input and output types.`,
    boundary:
      "no dependency: the platform `fetch` (or the one passed in). A refusal throws `ApiError` with its problem details.",
    runtime: "isomorphic",
  });
  return [
    header,
    "",
    ...types,
    "",
    "/** How the client reaches the API. */",
    "export interface ClientOptions {",
    "  /** The region endpoint, such as `https://api.example.com`; a path prefix (`https://example.com/api`) is kept. */",
    "  readonly baseUrl: string;",
    "  /** The bearer token (an API key or an OAuth access token). */",
    "  readonly token?: string;",
    "  /** The pinned dated API version, sent as `Stackra-Version`. */",
    "  readonly version?: string;",
    "  /** The fetch to use; the platform's by default. */",
    "  readonly fetch?: typeof fetch;",
    "}",
    "",
    "/** Per-call options. */",
    "export interface CallOptions {",
    "  /** Sent as `Idempotency-Key` on a write, so a retried write runs once; a write without one gets a fresh UUID. */",
    "  readonly idempotencyKey?: string;",
    "}",
    "",
    "/** One kind's row of the error table: what a refusal body that leaves a member out is filled in from. */",
    "interface KindRow {",
    "  readonly kind: string;",
    "  readonly category: string;",
    "  readonly title: string;",
    "  readonly retryable: boolean;",
    "}",
    "",
    "/** The kinds by HTTP status, written by stackra gen from @stackra/errors' one error table (ADR 0232). */",
    `const KINDS: Readonly<Record<string, KindRow>> = ${KINDS_BY_STATUS};`,
    "",
    "/** The customer page every refusal's `type` links into (`<page>#<code>`). */",
    `const PROBLEM_DOCS = ${JSON.stringify(PROBLEM_DOCS)};`,
    "",
    "/** A plain JSON object, or an empty one. */",
    "function recordOf(value: unknown): Record<string, unknown> {",
    '  return typeof value === "object" && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : {};',
    "}",
    "",
    "/** `value` when it is a string. */",
    "function textOf(value: unknown): string | undefined {",
    '  return typeof value === "string" ? value : undefined;',
    "}",
    "",
    "/**",
    " * A refused call, decoded from the API's RFC 9457 problem details (or an older error envelope, or Encore's typed",
    " * `{ code, message, details }`). A body that is not JSON is filled in from the status's row of the error table.",
    " */",
    "export class ApiError extends Error {",
    "  /** The HTTP status of the answer. */",
    "  readonly status: number;",
    "  /** The snake_case refusal code (`order_locked`); the kind for a body that names none. */",
    "  readonly code: string;",
    "  /** One of the ten kinds (`conflict`); branch on it and on `retryable`, never on the message. */",
    "  readonly kind: string;",
    "  /** The kind's category (the same word, except `precondition_failed` for `failed_precondition`). */",
    "  readonly category: string;",
    "  /** Whether the same call may succeed later. */",
    "  readonly retryable: boolean;",
    "  /** The docs link of the code (the problem's `type`). */",
    "  readonly type: string;",
    "  /** The kind's short summary (the problem's `title`). */",
    "  readonly title: string;",
    "  /** The call's id for support: the problem's `correlationId`, else the `x-request-id` header. */",
    "  readonly correlationId: string | undefined;",
    "  /** The body as sent: the parsed JSON, or undefined when it was empty or not JSON. */",
    "  readonly body: unknown;",
    "",
    "  constructor(status: number, body: unknown, requestId?: string | null) {",
    "    const outer = recordOf(body);",
    "    // Encore's typed endpoints carry the problem in `details`.",
    '    const problem = typeof outer["retryable"] !== "boolean" && typeof recordOf(outer["details"])["code"] === "string" ? recordOf(outer["details"]) : outer;',
    '    const fallback = KINDS[String(status)] ?? KINDS[status >= 500 ? (status === 502 || status === 504 ? "503" : "500") : "400"];',
    '    const row = Object.values(KINDS).find((kind) => kind.kind === problem["kind"] || kind.category === problem["category"]) ?? fallback;',
    '    const code = textOf(problem["code"]) ?? row?.kind ?? "internal";',
    "    super(`${status} ${code}`);",
    '    this.name = "ApiError";',
    "    this.status = status;",
    "    this.code = code;",
    '    this.kind = row?.kind ?? "internal";',
    '    this.category = row?.category ?? "internal";',
    '    this.retryable = typeof problem["retryable"] === "boolean" ? problem["retryable"] : (row?.retryable ?? false);',
    '    this.type = textOf(problem["type"]) ?? `${PROBLEM_DOCS}#${code}`;',
    '    this.title = textOf(problem["title"]) ?? row?.title ?? "Error";',
    '    this.correlationId = textOf(problem["correlationId"]) ?? requestId ?? undefined;',
    "    this.body = body;",
    "  }",
    "}",
    "",
    `/** The public API of ${manifest.member}. */`,
    `export class ${client} {`,
    "  private readonly options: ClientOptions;",
    "",
    "  constructor(options: ClientOptions) {",
    "    this.options = options;",
    "  }",
    "",
    ...methods.flatMap((method) => [method, ""]),
    "  private async call(",
    "    method: string,",
    "    template: string,",
    "    pathParameters: readonly string[],",
    "    input: object,",
    "    options: CallOptions,",
    "  ): Promise<unknown> {",
    "    const idempotencyKey =",
    '      method === "GET" ? undefined : (options.idempotencyKey ?? globalThis.crypto.randomUUID());',
    "    const values = input as Record<string, unknown>;",
    "    const path = template.replace(/:(\\w+)/g, (_match, name: string) => encodeURIComponent(String(values[name])));",
    "    const rest = Object.fromEntries(Object.entries(values).filter(([name]) => !pathParameters.includes(name)));",
    '    const url = new URL(this.options.baseUrl.replace(/\\/+$/, "") + path);',
    '    if (method === "GET")',
    "      for (const [name, value] of Object.entries(rest))",
    '        if (value !== undefined) url.searchParams.set(name, typeof value === "string" ? value : JSON.stringify(value));',
    '    const headers: Record<string, string> = { accept: "application/json" };',
    '    if (this.options.token !== undefined) headers["authorization"] = `Bearer ${this.options.token}`;',
    '    if (this.options.version !== undefined) headers["stackra-version"] = this.options.version;',
    '    if (idempotencyKey !== undefined) headers["idempotency-key"] = idempotencyKey;',
    '    if (method !== "GET") headers["content-type"] = "application/json";',
    "    const response = await (this.options.fetch ?? fetch)(url, {",
    "      method,",
    "      headers,",
    '      ...(method === "GET" ? {} : { body: JSON.stringify(rest) }),',
    "    });",
    "    if (!response.ok) {",
    "      // A refusal: problem details, an older envelope, or a proxy's non-JSON page, never a parse error.",
    "      const text = await response.text();",
    "      let body: unknown;",
    "      try {",
    '        body = text === "" ? undefined : JSON.parse(text);',
    "      } catch {",
    "        body = undefined;",
    "      }",
    '      throw new ApiError(response.status, body, response.headers.get("x-request-id"));',
    "    }",
    "    return response.status === 204 ? undefined : await response.json();",
    "  }",
    "}",
    "",
  ].join("\n");
}

/** The Python SDK: standard library only. */
function pythonSdk(manifest: StackraManifest, operations: readonly Operation[]): string {
  const client = `${pascalCase(manifest.member)}Client`;
  const methods = operations.flatMap((operation) => [
    `    def ${operation.name}(self${operation.input === undefined ? "" : ", input: dict"}, idempotency_key: str | None = None):`,
    `        """\`${operation.key}\`: ${operation.method} ${operation.path}"""`,
    `        return self._call(${JSON.stringify(operation.method)}, ${JSON.stringify(operation.path)}, ${JSON.stringify(operation.pathParameters)}, ${operation.input === undefined ? "{}" : "input"}, idempotency_key)`,
    "",
  ]);
  return [
    `# ${GENERATED_NOTICE}; from stackra.manifest.json (the actions marked public)`,
    `# Purpose: the Python SDK of ${manifest.package}: one method per public action.`,
    "# Boundary: standard library only; a refusal raises ApiError with its RFC 9457 problem details.",
    "import json",
    "import re",
    "import urllib.error",
    "import urllib.parse",
    "import urllib.request",
    "import uuid",
    "",
    "",
    "# The kinds by HTTP status, written by stackra gen from @stackra/errors' one error table (ADR 0232).",
    `KINDS = json.loads(${JSON.stringify(KINDS_BY_STATUS)})`,
    `PROBLEM_DOCS = ${JSON.stringify(PROBLEM_DOCS)}`,
    "",
    "",
    "class ApiError(Exception):",
    '    """A refused call, decoded from the API\'s RFC 9457 problem details (or an older error envelope)."""',
    "",
    "    def __init__(self, status: int, body, request_id=None):",
    "        outer = body if isinstance(body, dict) else {}",
    "        # Encore's typed endpoints carry the problem in `details`.",
    '        details = outer.get("details")',
    '        problem = details if not isinstance(outer.get("retryable"), bool) and isinstance(details, dict) and isinstance(details.get("code"), str) else outer',
    '        fallback = KINDS.get(str(status)) or KINDS[("503" if status in (502, 504) else "500") if status >= 500 else "400"]',
    '        row = next((r for r in KINDS.values() if r["kind"] == problem.get("kind") or r["category"] == problem.get("category")), fallback)',
    '        code = problem.get("code") if isinstance(problem.get("code"), str) else row["kind"]',
    "        self.status = status",
    "        self.body = body",
    "        self.code = code",
    '        self.kind = row["kind"]',
    '        self.category = row["category"]',
    '        self.retryable = problem["retryable"] if isinstance(problem.get("retryable"), bool) else row["retryable"]',
    '        self.type = problem.get("type") if isinstance(problem.get("type"), str) else PROBLEM_DOCS + "#" + code',
    '        self.title = problem.get("title") if isinstance(problem.get("title"), str) else row["title"]',
    '        correlation_id = problem.get("correlationId")',
    "        self.correlation_id = correlation_id if isinstance(correlation_id, str) else request_id",
    '        super().__init__(f"{status} {code}")',
    "",
    "",
    `class ${client}:`,
    `    """The public API of ${manifest.member}."""`,
    "",
    "    def __init__(self, base_url: str, token: str | None = None, version: str | None = None):",
    '        self.base_url = base_url.rstrip("/")',
    "        self.token = token",
    "        self.version = version",
    "",
    ...methods,
    "    def _call(self, method: str, template: str, path_parameters: list, values: dict, idempotency_key):",
    '        if method == "GET":',
    "            idempotency_key = None",
    "        elif idempotency_key is None:",
    "            idempotency_key = str(uuid.uuid4())",
    '        path = re.sub(r":(\\w+)", lambda m: urllib.parse.quote(str(values[m.group(1)]), safe=""), template)',
    "        rest = {k: v for k, v in values.items() if k not in path_parameters}",
    "        url = self.base_url + path",
    "        data = None",
    '        headers = {"accept": "application/json"}',
    '        if method == "GET":',
    "            query = {k: v if isinstance(v, str) else json.dumps(v) for k, v in rest.items() if v is not None}",
    "            if query:",
    '                url += "?" + urllib.parse.urlencode(query)',
    "        else:",
    '            data = json.dumps(rest).encode("utf-8")',
    '            headers["content-type"] = "application/json"',
    "        if self.token is not None:",
    '            headers["authorization"] = "Bearer " + self.token',
    "        if self.version is not None:",
    '            headers["stackra-version"] = self.version',
    "        if idempotency_key is not None:",
    '            headers["idempotency-key"] = idempotency_key',
    "        request = urllib.request.Request(url, data=data, headers=headers, method=method)",
    "        try:",
    "            with urllib.request.urlopen(request) as response:",
    "                text = response.read()",
    "                return json.loads(text) if text else None",
    "        except urllib.error.HTTPError as error:",
    "            text = error.read()",
    "            try:",
    "                body = json.loads(text) if text else None",
    "            except ValueError:",
    "                # a proxy's non-JSON page: the status's row of the error table stands in",
    "                body = None",
    '            raise ApiError(error.code, body, error.headers.get("x-request-id")) from None',
    "",
  ].join("\n");
}

/** The PHP SDK: no dependency beyond the json and stream functions. */
function phpSdk(manifest: StackraManifest, operations: readonly Operation[]): string {
  const client = `${pascalCase(manifest.member)}Client`;
  const methods = operations.flatMap((operation) => [
    `    /** \`${operation.key}\`: ${operation.method} ${operation.path} */`,
    `    public function ${camelCase(operation.name)}(${operation.input === undefined ? "" : "array $input, "}?string $idempotencyKey = null): mixed`,
    "    {",
    `        return $this->call('${operation.method}', '${operation.path}', [${operation.pathParameters.map((name) => `'${name}'`).join(", ")}], ${operation.input === undefined ? "[]" : "$input"}, $idempotencyKey);`,
    "    }",
    "",
  ]);
  return [
    "<?php",
    "",
    `// ${GENERATED_NOTICE}; from stackra.manifest.json (the actions marked public)`,
    `// Purpose: the PHP SDK of ${manifest.package}: one method per public action.`,
    "// Boundary: json and stream functions only; a refusal throws ApiError with its RFC 9457 problem details.",
    "",
    "declare(strict_types=1);",
    "",
    `namespace Stackra\\Sdk\\${pascalCase(manifest.member)};`,
    "",
    "/** A refused call, decoded from the API's RFC 9457 problem details (or an older error envelope). */",
    "final class ApiError extends \\RuntimeException",
    "{",
    "    /** The kinds by HTTP status, written by stackra gen from @stackra/errors' one error table (ADR 0232). */",
    `    private const KINDS = '${KINDS_BY_STATUS}';`,
    `    private const PROBLEM_DOCS = '${PROBLEM_DOCS}';`,
    "",
    "    public readonly string $errorCode;",
    "    public readonly string $kind;",
    "    public readonly string $category;",
    "    public readonly bool $retryable;",
    "    public readonly string $type;",
    "    public readonly string $title;",
    "    public readonly ?string $correlationId;",
    "",
    "    public function __construct(public readonly int $status, public readonly mixed $body, ?string $requestId = null)",
    "    {",
    "        $kinds = json_decode(self::KINDS, true);",
    "        $outer = is_array($body) ? $body : [];",
    "        // Encore's typed endpoints carry the problem in `details`.",
    "        $details = $outer['details'] ?? null;",
    "        $problem = !is_bool($outer['retryable'] ?? null) && is_array($details) && is_string($details['code'] ?? null) ? $details : $outer;",
    "        $fallback = $kinds[(string) $status] ?? $kinds[$status >= 500 ? (in_array($status, [502, 504], true) ? '503' : '500') : '400'];",
    "        $row = $fallback;",
    "        foreach ($kinds as $candidate) {",
    "            if ($candidate['kind'] === ($problem['kind'] ?? null) || $candidate['category'] === ($problem['category'] ?? null)) {",
    "                $row = $candidate;",
    "                break;",
    "            }",
    "        }",
    "        $code = is_string($problem['code'] ?? null) ? $problem['code'] : $row['kind'];",
    "        $this->errorCode = $code;",
    "        $this->kind = $row['kind'];",
    "        $this->category = $row['category'];",
    "        $this->retryable = is_bool($problem['retryable'] ?? null) ? $problem['retryable'] : $row['retryable'];",
    "        $this->type = is_string($problem['type'] ?? null) ? $problem['type'] : self::PROBLEM_DOCS . '#' . $code;",
    "        $this->title = is_string($problem['title'] ?? null) ? $problem['title'] : $row['title'];",
    "        $this->correlationId = is_string($problem['correlationId'] ?? null) ? $problem['correlationId'] : $requestId;",
    '        parent::__construct("{$status} {$code}");',
    "    }",
    "}",
    "",
    `/** The public API of ${manifest.member}. */`,
    `final class ${client}`,
    "{",
    "    public function __construct(",
    "        private readonly string $baseUrl,",
    "        private readonly ?string $token = null,",
    "        private readonly ?string $version = null,",
    "    ) {}",
    "",
    ...methods,
    "    private function call(string $method, string $template, array $pathParameters, array $values, ?string $idempotencyKey): mixed",
    "    {",
    "        if ($method === 'GET') {",
    "            $idempotencyKey = null;",
    "        } elseif ($idempotencyKey === null) {",
    "            $bytes = random_bytes(16);",
    "            $bytes[6] = chr(ord($bytes[6]) & 0x0f | 0x40);",
    "            $bytes[8] = chr(ord($bytes[8]) & 0x3f | 0x80);",
    "            $idempotencyKey = vsprintf('%s%s-%s-%s-%s-%s%s%s', str_split(bin2hex($bytes), 4));",
    "        }",
    "        $path = preg_replace_callback('/:(\\w+)/', fn ($m) => rawurlencode((string) $values[$m[1]]), $template);",
    "        $rest = array_diff_key($values, array_flip($pathParameters));",
    "        $url = rtrim($this->baseUrl, '/') . $path;",
    "        $headers = ['Accept: application/json'];",
    "        $content = null;",
    "        if ($method === 'GET') {",
    "            $query = array_map(fn ($v) => is_string($v) ? $v : json_encode($v), array_filter($rest, fn ($v) => $v !== null));",
    "            if ($query !== []) {",
    "                $url .= '?' . http_build_query($query);",
    "            }",
    "        } else {",
    "            $content = json_encode((object) $rest, JSON_THROW_ON_ERROR);",
    "            $headers[] = 'Content-Type: application/json';",
    "        }",
    "        if ($this->token !== null) {",
    "            $headers[] = 'Authorization: Bearer ' . $this->token;",
    "        }",
    "        if ($this->version !== null) {",
    "            $headers[] = 'Stackra-Version: ' . $this->version;",
    "        }",
    "        if ($idempotencyKey !== null) {",
    "            $headers[] = 'Idempotency-Key: ' . $idempotencyKey;",
    "        }",
    "        $http = ['method' => $method, 'header' => implode(\"\\r\\n\", $headers), 'ignore_errors' => true];",
    "        if ($content !== null) {",
    "            $http['content'] = $content;",
    "        }",
    "        $text = file_get_contents($url, false, stream_context_create(['http' => $http]));",
    "        $status = (int) explode(' ', $http_response_header[0] ?? 'HTTP/1.1 0')[1];",
    "        // json_decode answers null for a non-JSON page, which ApiError fills in from the status's row.",
    "        $body = $text === '' || $text === false ? null : json_decode($text, true);",
    "        if ($status < 200 || $status >= 300) {",
    "            $requestId = null;",
    "            foreach ($http_response_header ?? [] as $line) {",
    "                if (stripos($line, 'x-request-id:') === 0) {",
    "                    $requestId = trim(substr($line, strlen('x-request-id:')));",
    "                }",
    "            }",
    "            throw new ApiError($status, $body, $requestId);",
    "        }",
    "        return $body;",
    "    }",
    "}",
    "",
  ].join("\n");
}

/**
 * The SDK files of `manifest`; none when it marks no action public.
 *
 * @example
 * emitSdks(manifest).map((file) => file.path);
 * // [".stackra/sdks/typescript/index.ts", ".stackra/sdks/python/orders_client.py", ".stackra/sdks/php/OrdersClient.php"]
 */
export function emitSdks(manifest: StackraManifest): readonly GeneratedFile[] {
  const operations = publicOperations(manifest);
  if (operations.length === 0) return [];
  const schemas = isObject(manifest.schemas) ? manifest.schemas : {};
  return [
    {
      path: ".stackra/sdks/typescript/index.ts",
      content: typescriptSdk(manifest, operations, schemas),
    },
    {
      path: `.stackra/sdks/python/${snakeCase(manifest.member)}_client.py`,
      content: pythonSdk(manifest, operations),
    },
    {
      path: `.stackra/sdks/php/${pascalCase(manifest.member)}Client.php`,
      content: phpSdk(manifest, operations),
    },
  ];
}
