/**
 * Stackra file contract:
 * Purpose: `fieldLines(fields)`, the property declarations of a generated model or shape: for each field its doc
 *          comment (its description, or `The <words>.`), its `@stackra/validation` decorator and the property, `!`
 *          when it is required and `?` when it may be left out, one blank line between fields; and the decorators
 *          they import.
 * Boundary: pure.
 * Runtime: node
 * Governing contract: ADR 0294 (shapes: the type plus the decorator is the rule); ADR 0007 (doc comments); STA-3294
 *                     question 7.
 */
import { DEFAULT_STRING_MAX } from "#node/constants/default-string-max.constant";
import { GENERATOR_FIELD_TYPES } from "#node/constants/generator-field-types.constant";
import { docComment } from "#node/functions/doc-comment.function";
import { fieldWords } from "#node/functions/field-words.function";
import { sentence } from "#node/functions/sentence.function";
import type { GeneratorField } from "#node/types/generator-field.type";

/**
 * The class-body lines and the decorator names they use.
 *
 * @param fields - the fields, in order.
 * @example
 * fieldLines([{ name: "title", type: "string", max: 120 }]).lines;
 * // ["  /** The title. *\/", "  @Str({ max: 120 })", "  title!: string;"]
 */
export function fieldLines(fields: readonly GeneratorField[]): {
  readonly lines: readonly string[];
  readonly decorators: readonly string[];
} {
  const lines: string[] = [];
  const decorators = new Set<string>();
  for (const field of fields) {
    const type = GENERATOR_FIELD_TYPES[field.type];
    if (type === undefined) continue;
    if (lines.length > 0) lines.push("");
    lines.push(...docComment(sentence(field.description ?? `The ${fieldWords(field.name)}`), "  "));
    if (type.decorator === "Str") lines.push(`  @Str({ max: ${field.max ?? DEFAULT_STRING_MAX} })`);
    else if (type.decorator !== undefined) lines.push(`  @${type.decorator}`);
    if (type.decorator !== undefined) decorators.add(type.decorator);
    lines.push(`  ${field.name}${field.optional === true ? "?" : "!"}: ${type.ts};`);
  }
  return { lines, decorators: [...decorators] };
}
