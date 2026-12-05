/**
 * Stackra file contract:
 * Purpose: `RESERVED_FIELD_NAMES`, the field names a generator refuses for a model or a shape: the columns gen and the
 *          model traits add themselves (`id`, `createdAt`, `updatedAt`, `deletedAt`, `tenantId`, `scopeId`,
 *          `version`, `publicId`), the members of the model and shape bases (`record`, `create`), the names an object
 *          already has from its prototype (`constructor`, `__proto__`, `toString`, …) and the JavaScript reserved
 *          words, so a generated field never doubles a column, never lets a client send its tenant or scope, and
 *          always compiles.
 * Boundary: data only; the generators' input schema checks every field name against it.
 * Runtime: node
 * Governing contract: ADR 0294 (decision 4: traits own their columns); ADR 0239 (the tenant comes from the call);
 *                     STA-3294 question 7 (review M2).
 */

/** Every reserved field name. */
export const RESERVED_FIELD_NAMES: ReadonlySet<string> = new Set([
  // Columns gen or a trait adds: the public id, timestamps, soft delete, tenant and scope, optimistic locking.
  "id",
  "publicId",
  "createdAt",
  "updatedAt",
  "deletedAt",
  "tenantId",
  "scopeId",
  "version",
  // Members of the model and shape bases.
  "record",
  "create",
  // Names every object has from its prototype.
  "constructor",
  "prototype",
  "__proto__",
  "__defineGetter__",
  "__defineSetter__",
  "__lookupGetter__",
  "__lookupSetter__",
  "hasOwnProperty",
  "isPrototypeOf",
  "propertyIsEnumerable",
  "toLocaleString",
  "toString",
  "valueOf",
  // JavaScript reserved words, strict-mode reserved words and literals.
  "arguments",
  "await",
  "break",
  "case",
  "catch",
  "class",
  "const",
  "continue",
  "debugger",
  "default",
  "delete",
  "do",
  "else",
  "enum",
  "eval",
  "export",
  "extends",
  "false",
  "finally",
  "for",
  "function",
  "if",
  "implements",
  "import",
  "in",
  "instanceof",
  "interface",
  "let",
  "new",
  "null",
  "package",
  "private",
  "protected",
  "public",
  "return",
  "static",
  "super",
  "switch",
  "this",
  "throw",
  "true",
  "try",
  "typeof",
  "undefined",
  "var",
  "void",
  "while",
  "with",
  "yield",
]);
