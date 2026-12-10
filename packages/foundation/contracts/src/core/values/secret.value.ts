/**
 * Stackra file contract:
 * Purpose: `Secret`, a secret value that redacts itself: `String(secret)`, a template literal, `JSON.stringify`,
 *          Node's `util.inspect` (so `console.log`) and the logger's `redact` all see `[redacted]`, never the value. The
 *          one way to the value is `reveal()`, written where the value is handed to the client that needs it (an
 *          `Authorization` header, a signing key), so a review finds every use by that word.
 * Boundary: a frozen value. The value lives in a module-private `WeakMap`, never in an own or enumerable property, so
 *           spreading, `Object.entries`, structured cloning of the object or a debugger's property list show nothing.
 *           `equals` compares two secrets without revealing either to the caller (constant time over equal lengths).
 *           It hides the value from accidental output only: code that calls `reveal()` holds the plain string.
 * Runtime: isomorphic
 * Governing contract: ADR 0147 (amendment 2026-12-09, STA-3957: redaction you cannot bypass); ADR 0173 (nobody reads a
 *                     value).
 */

/** What every rendering of a secret shows. */
const MASK = "[redacted]";

/** The values, by their secret; never reachable from the object itself. */
const VALUES = new WeakMap<Secret, string>();

/** Node's custom inspection hook (`util.inspect.custom`), named through the global registry so no Node import is needed. */
const INSPECT = Symbol.for("nodejs.util.inspect.custom");

/**
 * A secret value that never prints itself.
 *
 * @example
 * const key = Secret.of(process.env["RESEND_API_KEY"] ?? "");
 * `${key}`;                         // "[redacted]"
 * JSON.stringify({ key });          // '{"key":"[redacted]"}'
 * headers.set("authorization", `Bearer ${key.reveal()}`);
 */
export class Secret {
  private constructor(value: string) {
    VALUES.set(this, value);
    Object.freeze(this);
  }

  /** Wraps `value`. */
  static of(value: string): Secret {
    return new Secret(value);
  }

  /** Whether `value` is a `Secret`. */
  static is(value: unknown): value is Secret {
    return value instanceof Secret;
  }

  /** Whether the value is the empty string (an unset secret a store answered as empty). */
  get empty(): boolean {
    return this.reveal() === "";
  }

  /** The plain value, for the one call that hands it to its client. Never log, return or store what it gives. */
  reveal(): string {
    return VALUES.get(this) ?? "";
  }

  /** Whether `other` holds the same value, compared in constant time over equal lengths. */
  equals(other: Secret): boolean {
    const a = this.reveal();
    const b = other.reveal();
    if (a.length !== b.length) return false;
    let difference = 0;
    for (let index = 0; index < a.length; index += 1)
      difference |= (a.codePointAt(index) ?? 0) ^ (b.codePointAt(index) ?? 0);
    return difference === 0;
  }

  /** `[redacted]`: string conversion and template literals never show the value. */
  toString(): string {
    return MASK;
  }

  /** `[redacted]`: `JSON.stringify` never shows the value. */
  toJSON(): string {
    return MASK;
  }

  /** `[redacted]`: `+secret` or a comparison by value never sees it either. */
  [Symbol.toPrimitive](): string {
    return MASK;
  }

  /** `[redacted]`: Node's `util.inspect`, and so `console.log`, never shows the value. */
  [INSPECT](): string {
    return MASK;
  }
}
