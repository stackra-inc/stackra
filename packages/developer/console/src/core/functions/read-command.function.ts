/**
 * Stackra file contract:
 * Purpose: `readCommand(type)`, the structure of a command class: its kind options, its `@Argument` and `@Option`
 *          fields in declaration order with their value kinds (from `@Str`, `@Int`, `@Num`, `@List`), defaults and
 *          bounds, then the `@Option` fields of each shared set it takes with `@Options` (each marked with its `set`);
 *          read once per class and frozen. A flag a set shares with another option of the command is refused.
 * Boundary: reads decorator records and builds one instance with no arguments for the field initialisers; never runs
 *           `handle`. Refuses a wrong declaration with `ConsoleDeclarationError` (FR-005).
 * Runtime: isomorphic
 * Governing contract: STA-1730 spec FR-001 to FR-005; ADR 0294 (decisions 6 and 25); ADR 0506 (amendment 2026-11-03);
 *                     STA-2924 spec FR-001 to FR-003.
 */
import { kindOf } from "@stackra/container";
import { Int, List, Num, Str } from "@stackra/validation";

import type { CommandOptions } from "#contracts/types/command-options.type";
import { GLOBAL_OPTIONS } from "#core/constants/global-options.constant";
import { Argument } from "#core/decorators/argument.decorator";
import { Option } from "#core/decorators/option.decorator";
import { Options } from "#core/decorators/options.decorator";
import { ConsoleDeclarationError } from "#core/errors/console-declaration.error";
import type { CommandClass } from "#core/types/command-class.type";
import type { CommandField } from "#contracts/types/command-field.type";
import type { CommandStructure } from "#contracts/types/command-structure.type";
import type { ValueKind } from "#contracts/types/value-kind.type";

/** A class whose fields carry the decorators: a command, or a shared option set. */
type FieldHolder = abstract new (...args: never[]) => object;

/** Structures already read, by class. */
const READ = new WeakMap<CommandClass, CommandStructure>();

/** Long names and letters a command field may not take. */
const RESERVED_LONG = new Set([...Object.keys(GLOBAL_OPTIONS), "no-interaction", "no-ansi"]);
const RESERVED_SHORT = new Set([
  ...Object.values(GLOBAL_OPTIONS).flatMap((option) =>
    option.short === undefined ? [] : [option.short],
  ),
  "n",
]);

/** `dryRun` → `dry-run`. */
const kebab = (property: string) =>
  property.replaceAll(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);

/** The field initialisers, read from an instance built with no arguments; empty when the constructor throws. */
function defaultsOf(type: FieldHolder): Readonly<Record<string, unknown>> {
  try {
    return Reflect.construct(type, []) as Record<string, unknown>;
  } catch {
    return {};
  }
}

/** The value kind and bounds of one field, from the validation decorators on it. */
function valueOf(type: FieldHolder, property: string, role: CommandField["role"]) {
  const int = Int.members(type).get(property);
  const num = Num.members(type).get(property);
  const str = Str.members(type).get(property);
  const list = List.members(type).has(property);
  const rules = int ?? num ?? str;
  const kind: ValueKind =
    int !== undefined
      ? "integer"
      : num !== undefined
        ? "number"
        : str !== undefined || list || role === "argument"
          ? "string"
          : "boolean";
  return {
    kind,
    list,
    ...(rules?.min === undefined ? {} : { min: rules.min }),
    ...(rules?.max === undefined ? {} : { max: rules.max }),
    ...(str?.pattern === undefined ? {} : { pattern: str.pattern.source }),
  };
}

/**
 * The resolved hints of a tool declaration: `true` writes and may destroy (the MCP defaults); a read-only tool is
 * never destructive and always idempotent; a writing tool is destructive unless it says not, and idempotent only
 * when it says.
 */
function toolHints(tool: true | Exclude<CommandOptions["tool"], boolean | undefined>): {
  readonly readOnly: boolean;
  readonly destructive: boolean;
  readonly idempotent: boolean;
} {
  if (tool === true) return { readOnly: false, destructive: true, idempotent: false };
  if (tool.readOnly) return { readOnly: true, destructive: false, idempotent: true };
  return {
    readOnly: false,
    destructive: tool.destructive ?? true,
    idempotent: tool.idempotent ?? false,
  };
}

/**
 * The structure of `type`, read once.
 *
 * @throws ConsoleDeclarationError when the class is not a command or a field is declared wrongly.
 */
export function readCommand(type: CommandClass): CommandStructure {
  const cached = READ.get(type);
  if (cached !== undefined) return cached;
  const record = kindOf(type);
  if (record?.kind !== "command")
    throw new ConsoleDeclarationError(type.name, "it does not extend Command({ ... })");
  const options = record.options as unknown as Required<
    Omit<CommandOptions, "group" | "docs" | "tool">
  > &
    Pick<CommandOptions, "group" | "docs" | "tool">;
  const label = `${type.name} (${options.name})`;
  const defaults = defaultsOf(type);
  const argumentRecords = Argument.members(type);
  const optionRecords = Option.members(type);
  const flags = new Map<string, string>();
  const claim = (name: string, property: string) => {
    const holder = flags.get(name);
    if (holder !== undefined)
      throw new ConsoleDeclarationError(label, `${property} and ${holder} both use "${name}"`);
    flags.set(name, property);
  };

  const argumentFields: CommandField[] = [];
  for (const [key, given] of argumentRecords) {
    const property = String(key);
    if (optionRecords.has(key))
      throw new ConsoleDeclarationError(label, `${property} is both an @Argument and an @Option`);
    const value = valueOf(type, property, "argument");
    const initial = defaults[property];
    const previous = argumentFields.at(-1);
    // A prompted argument is asked for, so the invocation may leave it out.
    const required =
      initial === undefined && given.optional !== true && given.prompt === undefined && !value.list;
    if (previous?.list === true)
      throw new ConsoleDeclarationError(
        label,
        `${property} follows the list argument ${previous.property}`,
      );
    if (required && previous?.required === false)
      throw new ConsoleDeclarationError(
        label,
        `the required argument ${property} follows the optional ${previous.property}`,
      );
    const flag = kebab(property);
    claim(flag, property);
    argumentFields.push(
      Object.freeze({
        property,
        flag,
        role: "argument",
        ...value,
        required,
        ...(initial === undefined ? {} : { default: initial }),
        ...(given.description === undefined ? {} : { description: given.description }),
        ...(given.secret === undefined ? {} : { secret: given.secret }),
        ...(given.prompt === undefined ? {} : { prompt: given.prompt }),
        ...(given.choices === undefined ? {} : { choices: Object.freeze([...given.choices]) }),
      }),
    );
  }

  const optionFields: CommandField[] = [];
  // The `@Option` fields of `holder` (the command, or a shared set held in the command field `set`).
  const readOptions = (holder: FieldHolder, set?: string) => {
    const fieldDefaults = set === undefined ? defaults : defaultsOf(holder);
    for (const [key, given] of Option.members(holder)) {
      const property = String(key);
      const named = set === undefined ? property : `${set}.${property}`;
      const flag = kebab(property);
      if (RESERVED_LONG.has(flag))
        throw new ConsoleDeclarationError(label, `--${flag} (${named}) is a global option`);
      if (given.short !== undefined) {
        if (!/^[A-Za-z]$/.test(given.short))
          throw new ConsoleDeclarationError(label, `-${given.short} (${named}) must be one letter`);
        if (RESERVED_SHORT.has(given.short))
          throw new ConsoleDeclarationError(label, `-${given.short} (${named}) is a global option`);
        claim(`-${given.short}`, named);
      }
      claim(flag, named);
      // An option with choices takes one of them, so it is a string even without @Str.
      const read = valueOf(holder, property, "option");
      const value =
        given.choices !== undefined && read.kind === "boolean"
          ? { ...read, kind: "string" as const }
          : read;
      const initial = fieldDefaults[property];
      optionFields.push(
        Object.freeze({
          property,
          flag,
          role: "option",
          ...value,
          required: false,
          ...(initial === undefined ? {} : { default: initial }),
          ...(given.short === undefined ? {} : { short: given.short }),
          ...(given.description === undefined ? {} : { description: given.description }),
          ...(given.secret === undefined ? {} : { secret: given.secret }),
          ...(given.prompt === undefined ? {} : { prompt: given.prompt }),
          ...(given.choices === undefined ? {} : { choices: Object.freeze([...given.choices]) }),
          ...(set === undefined ? {} : { set }),
        }),
      );
    }
  };
  readOptions(type);
  // Each shared set joins the options once; a flag it shares with the command or another set is refused by `claim`.
  for (const [key, set] of Options.members(type)) {
    const property = String(key);
    if (optionRecords.has(key) || argumentRecords.has(key))
      throw new ConsoleDeclarationError(
        label,
        `${property} holds an @Options set and is also an @Argument or @Option`,
      );
    readOptions(set, property);
  }

  // `--no-<x>` is the negation of `--<x>`, so a command declares one of them, never both (`infra` and `noInfra`).
  const optionFlags = new Map(optionFields.map((field) => [field.flag, field.property]));
  for (const [flag, property] of optionFlags)
    if (flag.startsWith("no-") && optionFlags.has(flag.slice(3)))
      throw new ConsoleDeclarationError(
        label,
        `--${flag} (${property}) is the negation of --${flag.slice(3)} (${optionFlags.get(flag.slice(3)) ?? ""}); declare one of them`,
      );
  if (options.passthrough && argumentFields.length + optionFields.length > 0)
    throw new ConsoleDeclarationError(
      label,
      "a passthrough command declares no @Argument or @Option; it reads io.rest",
    );
  const structure: CommandStructure = Object.freeze({
    name: options.name,
    description: options.description,
    hidden: options.hidden,
    aliases: options.aliases,
    audit: options.audit,
    bin: options.bin,
    passthrough: options.passthrough,
    examples: options.examples,
    ...(options.group === undefined ? {} : { group: options.group }),
    ...(options.docs === undefined ? {} : { docs: options.docs }),
    ...(options.tool === undefined || options.tool === false
      ? {}
      : { tool: toolHints(options.tool) }),
    arguments: Object.freeze(argumentFields),
    options: Object.freeze(optionFields),
  });
  READ.set(type, structure);
  return structure;
}
