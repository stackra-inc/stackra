/**
 * Stackra file contract:
 * Purpose: `checkEncoreEndpoints`, the refusals of a service's `encore.endpoints` section (STA-2934):
 *          `service_endpoints_invalid` (the section on a member that is not a service, a mode that is not an
 *          `EncoreEndpointMode` case, an `actor` that is not `{ from, name }` with an identifier name, `keyFields` that are
 *          not a list of identifiers, or an `actor` in
 *          raw mode, where nothing reads it), `endpoint_actor_unresolved` (an `actor` whose `from` is one of the member's
 *          own `#` specifiers but whose file does not export `name`), `typed_endpoint_tsconfig_path` (a typed service whose
 *          tsconfig.json does not map `~encore/*` to `./encore.gen/*`), and, in typed mode, for each action or query the
 *          endpoints file adapts: `typed_endpoint_stream` (a `stream: true` call, which a typed Encore endpoint cannot
 *          answer), `typed_endpoint_shape` (an input or output schema reference no manifest holds, or an input or output
 *          that is not an object, which Encore refuses as a request or response type), `typed_endpoint_query_shape`
 *          (a GET or DELETE input field that is an object or a list of objects, which Encore cannot read from a query
 *          string) and `typed_endpoint_reserved_field` (an output field named `cacheControl`, the field the generated
 *          answer type declares as the `Cache-Control` header).
 * Boundary: pure; reads the IR's `encoreEndpoints`, its files' exports and the built manifest (entries and schemas,
 *           a hosted package's from its manifest). Runs in the full pass beside the other whole-member checks. Raw mode
 *           with no `actor` has nothing to check.
 * Runtime: isomorphic
 * Governing contract: ADR 0237 (STA-2934 note: the typed opt-in); ADR 0294 (decision 22: a refusal carries its fix);
 *                     ADR 0098 (the actor from the credential).
 */
import type { StackraManifest } from "@stackra/contracts";
import { EncoreEndpointMode, Enum } from "@stackra/contracts";

import { encoreAdapterTargets } from "#core/functions/encore-adapter-targets.function";
import { encoreSchemasOf } from "#core/functions/encore-schemas-of.function";
import { schemaKeyOf } from "#core/functions/schema-key-of.function";
import type { GenError } from "#core/types/gen-error.type";
import type { MemberIR } from "#core/types/member-ir.type";
import type { RefusalCode } from "#core/types/refusal-code.type";

/** A JSON Schema node, read loosely. */
type Node = Readonly<Record<string, unknown>>;

/** The file a configuration refusal points at. */
const CONFIG_FILE = "stackra.config.ts";

/** The output field the generated answer type declares as the `Cache-Control` header (ADR 0325 rule 22). */
const CACHE_CONTROL_FIELD = "cacheControl";

/** Methods whose input Encore reads from the query string. */
const QUERY_METHODS: ReadonlySet<string> = new Set(["GET", "DELETE", "HEAD"]);

/** One refusal. */
function refusal(
  code: RefusalCode,
  file: string,
  subject: string,
  message: string,
  fix: string,
): GenError {
  return { code, file, line: 0, column: 0, subject, message, fix };
}

/** One `service_endpoints_invalid` refusal of the section. */
function invalid(message: string, fix: string): GenError {
  return refusal("service_endpoints_invalid", CONFIG_FILE, "encore.endpoints", message, fix);
}

/** `node`, followed through `$ref`s into `schemas` (at most a few hops, so a cycle ends). */
function resolve(node: unknown, schemas: Readonly<Record<string, unknown>>): Node | undefined {
  let current = node;
  for (let hop = 0; hop < 8; hop += 1) {
    if (typeof current !== "object" || current === null || Array.isArray(current)) return undefined;
    const key = schemaKeyOf(current);
    if (key === undefined) return current as Node;
    current = schemas[key];
  }
  return undefined;
}

/** Whether a resolved schema is an object (a `type` of `object`, or `properties` with no `type`). */
function isObject(schema: Node | undefined): boolean {
  if (schema === undefined) return false;
  const declared = schema["type"];
  return (
    declared === "object" || (declared === undefined && typeof schema["properties"] === "object")
  );
}

/** Whether a query field's schema is an object or a list of objects, which a query string cannot carry. */
function isNested(field: unknown, schemas: Readonly<Record<string, unknown>>): boolean {
  const schema = resolve(field, schemas);
  if (schema === undefined) return false;
  const kinds = Array.isArray(schema["type"]) ? schema["type"] : [schema["type"]];
  if (isObject(schema) || kinds.includes("object")) return true;
  return kinds.includes("array") && isObject(resolve(schema["items"], schemas));
}

/**
 * The refusals of `ir`'s `encore.endpoints` section and, in typed mode, of its typed endpoints.
 *
 * @param ir - the member read by discovery.
 * @param manifest - the manifest built from `ir`.
 * @example
 * checkEncoreEndpoints(ir, manifest).map((error) => error.code); // ["typed_endpoint_stream"]
 */
export function checkEncoreEndpoints(ir: MemberIR, manifest: StackraManifest): GenError[] {
  const section = ir.encoreEndpoints;
  if (section === undefined) return [];
  const errors: GenError[] = [];
  if (ir.layout !== "service")
    return [
      invalid(
        `a ${ir.layout} has no service endpoints, so it cannot set encore.endpoints`,
        "remove the encore section; only defineService takes it",
      ),
    ];
  if (!(Enum.values(EncoreEndpointMode) as readonly string[]).includes(section.mode))
    return [
      invalid(
        `encore.endpoints.mode is ${JSON.stringify(section.mode)}, not an EncoreEndpointMode`,
        "write mode: EncoreEndpointMode.Typed (or EncoreEndpointMode.Raw, the default)",
      ),
    ];
  const { actor } = section;
  if (actor !== undefined) {
    const from = (actor as { from?: unknown } | null)?.from;
    const name = (actor as { name?: unknown } | null)?.name;
    const keyFields = (actor as { keyFields?: unknown } | null)?.keyFields;
    if (section.mode !== EncoreEndpointMode.Typed)
      errors.push(
        invalid(
          "encore.endpoints.actor is read only by typed endpoints; raw ones authenticate with CallAuthenticator",
          "remove actor, or set mode: EncoreEndpointMode.Typed",
        ),
      );
    else if (
      typeof from !== "string" ||
      from === "" ||
      typeof name !== "string" ||
      !/^[A-Za-z_$][\w$]*$/.test(name)
    )
      errors.push(
        invalid(
          "encore.endpoints.actor must name an exported function as { from, name }",
          'write actor: { from: "#node/auth/actor-of-auth-data.function", name: "actorOfAuthData" }',
        ),
      );
    else if (
      keyFields !== undefined &&
      (!Array.isArray(keyFields) ||
        keyFields.some((field) => typeof field !== "string" || !/^[A-Za-z_$][\w$]*$/.test(field)))
    )
      errors.push(
        invalid(
          "encore.endpoints.actor.keyFields must list the auth-data field names that mark an API key",
          'write keyFields: ["apiKeyId"], or remove it when the auth data marks a key only with call, credential, scopes or sandbox',
        ),
      );
    else if (
      from.startsWith("#") &&
      !ir.files.some(
        (file) => file.importPath === from && file.names.some((exported) => exported.name === name),
      )
    )
      errors.push(
        refusal(
          "endpoint_actor_unresolved",
          CONFIG_FILE,
          "encore.endpoints.actor",
          `no file of the member at ${from} exports ${name}`,
          `export function ${name}(authData: AuthData): Actor from the file ${from} names, or fix actor`,
        ),
      );
  }
  if (section.mode !== EncoreEndpointMode.Typed) return errors;
  if (section.encorePath !== true)
    errors.push(
      refusal(
        "typed_endpoint_tsconfig_path",
        "tsconfig.json",
        "compilerOptions.paths",
        "a typed service's generated http.ts imports ~encore/auth, which the service runtime's bundler resolves only through a tsconfig path",
        'add "~encore/*": ["./encore.gen/*"] to compilerOptions.paths of tsconfig.json (stackra encore:prepare keeps it)',
      ),
    );

  const schemas = encoreSchemasOf(ir, manifest);
  for (const { entry, key, method } of encoreAdapterTargets(ir, manifest).actions) {
    const file = typeof entry["file"] === "string" ? entry["file"] : CONFIG_FILE;
    if (entry["stream"] === true)
      errors.push(
        refusal(
          "typed_endpoint_stream",
          file,
          key,
          `${key} declares stream: true, which a typed endpoint cannot answer`,
          "keep this service in raw mode, or move the streaming call to a raw-mode service",
        ),
      );
    for (const side of ["input", "output"] as const) {
      const value = entry[side];
      if (value === undefined) continue;
      const schemaKey = schemaKeyOf(value);
      const schema = resolve(value, schemas);
      if (schemaKey === undefined || schema === undefined)
        errors.push(
          refusal(
            "typed_endpoint_shape",
            file,
            key,
            `the ${side} schema of ${key} is not in the manifest or a hosted package's, so it has no wire type`,
            `declare the ${side} as a Schema class of the member, or of the hosted package whose manifest lists it`,
          ),
        );
      else if (!isObject(schema))
        errors.push(
          refusal(
            "typed_endpoint_shape",
            file,
            key,
            `the ${side} of ${key} (${schemaKey}) is not an object, which the service runtime refuses as a ${side === "input" ? "request" : "response"} type`,
            `make the ${side} a Schema class with fields (wrap a list in a field: { items: [...] })`,
          ),
        );
      else if (
        side === "output" &&
        Object.hasOwn((schema["properties"] ?? {}) as object, CACHE_CONTROL_FIELD)
      )
        errors.push(
          refusal(
            "typed_endpoint_reserved_field",
            file,
            `${key}.${CACHE_CONTROL_FIELD}`,
            `the output of ${key} (${schemaKey}) has a field named ${CACHE_CONTROL_FIELD}, which a typed answer sends as its Cache-Control header`,
            `rename the output field ${CACHE_CONTROL_FIELD}, or keep this service in raw mode`,
          ),
        );
      else if (side === "input" && QUERY_METHODS.has(method))
        for (const [field, fieldSchema] of Object.entries(
          (schema["properties"] ?? {}) as Readonly<Record<string, unknown>>,
        ))
          if (isNested(fieldSchema, schemas))
            errors.push(
              refusal(
                "typed_endpoint_query_shape",
                file,
                `${key}.${field}`,
                `${method} ${key} reads ${field} from the query string, but it is an object or a list of objects`,
                "flatten the field into scalar fields, or make the call an action on POST",
              ),
            );
    }
  }
  return errors;
}
