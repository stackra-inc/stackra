/**
 * Stackra file contract:
 * Purpose: `checkUnclassifiedFields`, the gen rule `field_unclassified`: a model field whose name looks personal or
 *          secret (`UNCLASSIFIED_FIELD_NAMES`) must say what it holds, with `@Classified` (or a `@Classify` class) when
 *          it is personal or regulated data or a credential, or with `@Unclassified("reason")` when it is neither (a
 *          one-way hash, a public code, a ciphertext useless without its key). Without either, the logger's `redact`,
 *          the panel export, erasure and change capture treat the value as plain data, so it would reach a log line,
 *          an export or a span in clear.
 * Boundary: pure, over the IR: the member's own models and their shapes only (a package's models are checked by its
 *           own gen). A shape kind other than `model` is not checked: the rule guards what is stored. The name is
 *           compared lower case with letters and digits only, by ending, as the logger's field list is.
 * Runtime: isomorphic
 * Governing contract: ADR 0147 (amendment 2026-12-09, STA-3957: redaction you cannot bypass); ADR 0134 (decision 2:
 *                     classification); ADR 0540 (decision 6: the readers read `@Classified`).
 */
import { classifyOptionsOf } from "#core/functions/classify-options-of.function";
import { unclassifiedFieldEnding } from "#core/functions/unclassified-field-ending.function";
import type { GenError } from "#core/types/gen-error.type";
import type { MemberIR } from "#core/types/member-ir.type";

/**
 * The refusals of the classification-coverage rule.
 *
 * @example
 * checkUnclassifiedFields(ir).map((error) => error.subject); // ["IssuedToken.tokenHash"]
 */
export function checkUnclassifiedFields(ir: MemberIR): GenError[] {
  const errors: GenError[] = [];
  for (const declared of ir.classes) {
    if (declared.kind !== "model") continue;
    const shape = ir.shapes.find(
      (candidate) => candidate.name === declared.name && candidate.file === declared.file,
    );
    for (const field of shape?.fields ?? []) {
      // Classified (either decorator) or opted out with a reason: the field says what it holds.
      if (field.classified !== undefined || field.unclassified !== undefined) continue;
      if (classifyOptionsOf(declared, field.name) !== undefined) continue;
      const ending = unclassifiedFieldEnding(field.name);
      if (ending === undefined) continue;
      errors.push({
        code: "field_unclassified",
        file: declared.file,
        line: 0,
        column: 0,
        subject: `${declared.name}.${field.name}`,
        message: `${declared.name}.${field.name} looks like personal data or a secret (its name ends with "${ending}") but carries no @Classified class and no @Unclassified reason, so the logs, exports and erasure would treat its value as plain data`,
        fix: `add \`@Classified(DataClassification.<Class>)\` to ${field.name} (Personal, Financial, Health, Pseudonymous, Regulated or Credential), or \`@Unclassified("<why it holds no personal data or usable secret>")\``,
      });
    }
  }
  return errors;
}
