/**
 * Stackra file contract:
 * Purpose: `effectiveConfig({ product, organisation, scope, person })`, the configuration one person's assistant
 *          runs with: the product's complete configuration narrowed by each layer in that order (the scope layer is
 *          the ADR's tenant layer; house rule R-59 keeps the word `tenant` in `@stackra/tenancy`), path by path, by the
 *          rule `ASSISTANT_CONFIG_NARROWING` gives it; then the minors rule (strict mode forces dictation on the device
 *          only and memory off, ADR 0538 decision 27).
 * Boundary: pure; the product configuration is not changed. Only the organisation and scope layers may write
 *           content (the name, greeting, starters, guidance, fixed answers: plan section 5); the person's layer only
 *           narrows, so a person can never rewrite the guidance or a fixed answer. A layer can only narrow otherwise: a path with no rule, or a value
 *           of the wrong type, is ignored, never applied (fail closed). A `pick` keeps a layer's default only when it
 *           is still in the narrowed list, and otherwise falls back to the product's default or the list's first
 *           entry. The result is checked by `ASSISTANT_CONFIG_SCHEMA` before it is returned. Storage of the layers
 *           and the editor come later.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 27 and 31); the approved kit plan, section 5 (tenant layering).
 */
import { ASSISTANT_CONFIG_NARROWING } from "#contracts/config/assistant-config-narrowing.constant";
import { ASSISTANT_CONFIG_SCHEMA } from "#contracts/config/assistant-config-schema.constant";
import type { AssistantConfig } from "#contracts/config/assistant-config.type";
import type { EffectiveConfigLayers } from "#core/types/effective-config-layers.type";

/** The value at a dotted path, or `undefined`. */
function read(root: unknown, path: string): unknown {
  let node: unknown = root;
  for (const key of path.split(".")) {
    if (typeof node !== "object" || node === null || !Object.hasOwn(node, key)) return undefined;
    node = (node as Record<string, unknown>)[key];
  }
  return node;
}

/** Writes `value` at a dotted path of a plain-object tree the caller owns. */
function write(root: Record<string, unknown>, path: string, value: unknown): void {
  const keys = path.split(".");
  let node = root;
  for (const key of keys.slice(0, -1)) {
    if (typeof node[key] !== "object" || node[key] === null) node[key] = {};
    node = node[key] as Record<string, unknown>;
  }
  node[keys.at(-1) as string] = value;
}

/** True when two values are of the same kind for a rule: both strings, numbers, booleans or arrays. */
const sameKind = (a: unknown, b: unknown): boolean =>
  Array.isArray(a) ? Array.isArray(b) : typeof a === typeof b;

/** `current` narrowed by `wanted` under `rule`; `current` itself when the layer's value does not fit. */
function narrow(
  rule: (typeof ASSISTANT_CONFIG_NARROWING)[string],
  current: unknown,
  wanted: unknown,
): unknown {
  switch (rule.rule) {
    case "and": {
      return typeof wanted === "boolean" ? current === true && wanted : current;
    }
    case "or": {
      return typeof wanted === "boolean" ? current === true || wanted : current;
    }
    case "min": {
      return typeof wanted === "number" && typeof current === "number"
        ? Math.min(current, wanted)
        : current;
    }
    case "subset": {
      if (!Array.isArray(wanted)) return current;
      if (current === undefined) return wanted;
      return Array.isArray(current) ? current.filter((item) => wanted.includes(item)) : current;
    }
    case "union": {
      if (!Array.isArray(wanted) || !Array.isArray(current)) return current;
      return [...current, ...wanted.filter((item) => !current.includes(item))];
    }
    case "stricter": {
      const from = rule.order.indexOf(current as string);
      const to = rule.order.indexOf(wanted as string);
      return to > from ? wanted : current;
    }
    case "pick":
    case "content": {
      return current === undefined || sameKind(current, wanted) ? wanted : current;
    }
  }
}

/**
 * The effective configuration.
 *
 * @throws ZodError when the narrowed configuration fails the schema (a layer emptied a list that must keep one entry).
 * @example
 * const config = effectiveConfig({ product, scope: { public: { modes: ["ask"] } }, person: { enabled: false } });
 */
export function effectiveConfig(layers: EffectiveConfigLayers): AssistantConfig {
  const result = structuredClone(layers.product) as unknown as Record<string, unknown>;
  const stack = [
    [layers.organisation, true],
    [layers.scope, true],
    [layers.person, false],
  ] as const;
  for (const [layer, mayWriteContent] of stack) {
    if (layer === undefined) continue;
    for (const [path, rule] of Object.entries(ASSISTANT_CONFIG_NARROWING)) {
      if (rule.rule === "content" && !mayWriteContent) continue;
      const wanted = read(layer, path);
      if (wanted !== undefined) write(result, path, narrow(rule, read(result, path), wanted));
    }
  }
  for (const [path, rule] of Object.entries(ASSISTANT_CONFIG_NARROWING)) {
    if (rule.rule !== "pick") continue;
    const list = read(result, rule.from);
    const chosen = read(result, path);
    if (Array.isArray(list) && !list.includes(chosen)) {
      const fallback = read(layers.product, path);
      write(result, path, list.includes(fallback) ? fallback : list[0]);
    }
  }
  if (read(result, "server.privacy.minors.mode") === "strict") {
    write(result, "public.voice.dictation.onDeviceOnly", true);
    write(result, "public.memory.enabled", false);
    write(result, "server.memory.memory.enabled", false);
  }
  return ASSISTANT_CONFIG_SCHEMA.parse(result);
}
