/**
 * Stackra file contract:
 * Purpose: `encryptedFieldContext`, the cipher context of one encrypted field, `<model key>.<field>` (with
 *          `@<scope id>` for a `HasEncryptedFields({ scope })` row, and `#<row id>` for a
 *          `HasEncryptedFields({ bindRow })` row), which
 *          `EncryptedFieldsSubscriber` seals and opens under and `EncryptedFieldsResealService` re-seals under, so the
 *          two never disagree on where a sealed value belongs.
 * Boundary: derives the model key from the entity metadata's module schema and class name as gen's `modelKey` does
 *           (`<schema>.<snake(Class)>`, the table and column of the value); the scope id and the row id are the
 *           caller's, read from the row. An empty scope id or row id is refused: a value bound to no scope (or no
 *           row) would open in every scope's (or every row's) column.
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decision 20: a model's schema is its module key); ADR 0173; registry gap R-36 (owner
 *                     decision 23); gap gov7 (stackra-312); gap gov8 (stackra-330); ADR 0476 (as amended
 *                     2026-12-09: the row binding, STA-3977 F5).
 */

/** A module key, which a model's Postgres schema is (ADR 0294 decision 20). */
const MODULE_KEY = /^[a-z][a-z0-9_]*$/;

/**
 * The cipher context of `field`: `<model key>.<field>`, then `@<scope id>` for a scope-bound row, then `#<row id>`
 * for a row-bound one.
 *
 * @param meta - the entity metadata's `schema` and `className`.
 * @param field - the encrypted field.
 * @param scopeId - the owning scope's id, for a `HasEncryptedFields({ scope })` model; omitted otherwise.
 * @param rowId - the row's primary key, for a `HasEncryptedFields({ bindRow })` model; omitted otherwise.
 * @throws TypeError when the entity has no module schema to derive its model key from, or `scopeId` or `rowId` is
 *         empty.
 * @example
 * encryptedFieldContext({ schema: "crm", className: "CustomerContact" }, "email"); // "crm.customer_contact.email"
 * encryptedFieldContext({ schema: "ai", className: "Message" }, "content", "scp_1"); // "ai.message.content@scp_1"
 * encryptedFieldContext({ schema: "crm", className: "Lead" }, "email", undefined, "led_1"); // "crm.lead.email#led_1"
 */
export function encryptedFieldContext(
  meta: { readonly schema?: string | undefined; readonly className: string },
  field: string,
  scopeId?: string,
  rowId?: string,
): string {
  const { schema } = meta;
  if (schema === undefined || !MODULE_KEY.test(schema))
    throw new TypeError(
      `${meta.className} has no module schema, so its encrypted fields have no cipher context`,
    );
  // the same snake_case gen's `modelKey` gives a class name
  const model = meta.className.replaceAll(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase();
  let context = `${schema}.${model}.${field}`;
  if (scopeId !== undefined) {
    if (scopeId === "")
      throw new TypeError(
        `${meta.className}.${field} is bound to its row's scope, so the row must hold the scope's id`,
      );
    context += `@${scopeId}`;
  }
  // the row binding goes last, after `#`, a character neither a module key nor a public id holds (STA-3977 F5)
  if (rowId === undefined) return context;
  if (rowId === "")
    throw new TypeError(
      `${meta.className}.${field} is bound to its row, so the row must hold its primary key`,
    );
  return `${context}#${rowId}`;
}
