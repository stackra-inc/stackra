/**
 * Stackra file contract:
 * Purpose: `EncryptedFieldsOptions`, the options `HasEncryptedFields({ subject, lookup, scope, bindRow }, ...fields)` takes:
 *          the property that names the data subject each row's encrypted fields are sealed for, the fields that keep a
 *          blind index for equality lookup, the property naming the scope each row is bound to, and whether each
 *          value is bound to its row as well.
 * Boundary: a type only; `HasEncryptedFields` checks it when the model is defined and records it in the trait registry.
 * Runtime: isomorphic
 * Governing contract: ADR 0188 (decision 2); ADR 0212 (crypto-shredding); gap gov2 (stackra-263); gap gov9
 *                     (stackra-313); gap gov8 (stackra-330); ADR 0476 (as amended 2026-12-09: `bindRow`, STA-3977).
 */

/** How a model's encrypted fields are keyed. */
export interface EncryptedFieldsOptions {
  /**
   * The property holding the subject's public id (`userId`, or `id` for the subject's own row). Each row's encrypted
   * fields are sealed under that subject's own key, so erasing the subject (destroying its salt) shreds them.
   */
  readonly subject?: string | undefined;

  /**
   * Encrypted fields that also keep a blind index, an HMAC of the plain text under the scope's key in the property
   * `<field>Bidx` (column `<field>_bidx`) the model declares, so `whereEncrypted` finds a row by equal value. Not with
   * `subject`: an index under the scope's key would outlive the subject's shred.
   */
  readonly lookup?: readonly string[] | undefined;

  /**
   * The property holding the id of the scope that owns the row (`tenantId` on a `BelongsToTenant` model). Each value
   * is then bound to `<model key>.<field>@<scope id>`, so a sealed value copied into another scope's row does not open
   * (ADR 0476). The property must hold an id whenever a value is sealed or opened.
   */
  readonly scope?: string | undefined;

  /**
   * Binds each value to its row too: the context gains `#<primary key>`, so a sealed value copied into another row of
   * the same table and scope does not open (STA-3977 F5). `true` opens only row-bound values. `"migrating"` seals
   * row-bound and still opens a value sealed before the binding, for the window in which
   * `EncryptedFieldsResealService.reseal(em, Model, { rebind: true })` moves the stored rows over; switch to `true`
   * once a run reports no row left. The model needs a single-column primary key set before the write (a public id).
   */
  readonly bindRow?: boolean | "migrating" | undefined;
}
