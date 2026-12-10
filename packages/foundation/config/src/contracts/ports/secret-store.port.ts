/**
 * Stackra file contract:
 * Purpose: the SecretStore port: where a `@Secret("NAME")` field's value comes from. The runtime binds the driver of
 *          its target (Encore secrets, the Worker's bindings, AWS Secrets Manager), so config never knows the store.
 * Boundary: an abstract class that is its own token. It resolves one name to one value and lists nothing, so no caller
 *           can enumerate secrets. `secret(name)` answers the value as a `Secret`, which redacts itself in every
 *           rendering (ADR 0147 amendment 2026-12-09); new code reads through it and calls `reveal()` only where the
 *           value is handed to its client. `get(name)` is the plain-string read every driver implements; it stays for
 *           the callers not yet moved (STA-3996) and becomes the driver-facing read once they are. Lives in `contracts/`, the `./contracts` entry (the other entries
 *           are `.`, `./react`, `./testing`; ADR 0294 decision 15).
 * Runtime: isomorphic
 * Governing contract: ADR 0173 (nobody reads a value), ADR 0146 as amended by 0305 (rule 34), ADR 0294 (decisions 16
 *                     and 17); ADR 0147 (amendment 2026-12-09, STA-3957: the `Secret` value).
 */
import { Port, Secret } from "@stackra/contracts";

/** Resolves a secret by its name, blind: the caller holds the value, never a list of them. */
export abstract class SecretStore extends Port {
  /** Type-only port key, so `DriverName<SecretStore>` narrows to this port's drivers. */
  declare readonly "~key": "config.SecretStore";

  /**
   * The value of the secret `name` (SCREAMING_SNAKE, such as `RESEND_API_KEY`).
   * @returns undefined when the store has no such secret.
   */
  abstract get(name: string): string | undefined;

  /**
   * The value of the secret `name` as a `Secret`, which prints `[redacted]` in a log line, an error, JSON or a template
   * literal; call `reveal()` only where the value goes to its client.
   *
   * @returns undefined when the store has no such secret.
   * @example
   * const key = secrets.secret("RESEND_API_KEY");
   * logger.info("mail.configured", { key }); // key: "[redacted]"
   * headers.set("authorization", `Bearer ${key?.reveal() ?? ""}`);
   */
  secret(name: string): Secret | undefined {
    const value = this.get(name);
    return value === undefined ? undefined : Secret.of(value);
  }
}
