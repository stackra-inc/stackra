/**
 * Stackra file contract:
 * Purpose: `AuditEventDefinition`, the identity of one typed audit event (STA-3958): its `name` (the counter's name and
 *          the key `AuditConfig.sampling` reads), its locked audit `key` (`<name>@<major>`, the entry's `call.key`) and
 *          the share of events written to the trail when no configuration says otherwise.
 * Boundary: a type only. Each package declares its events as constants of this type next to the surface that records
 *           them; the name and key are the record's versioned identity, so a rename is a new major, never a setting.
 *           The sample rate is a default: `AuditConfig.sampling[name]` replaces it per deployment.
 * Runtime: isomorphic
 * Governing contract: ADR 0212 (decision 1, as amended 9 Dec 2026 by STA-3958); configuration-not-code (the sample
 *                     rate is a default an operator can change).
 */

/** The definition of one audit event. */
export interface AuditEventDefinition {
  /** The event's name, `<module>.<subject>.<verb>` (`webhook.signature_rejected`): the counter and the config key. */
  readonly name: string;

  /** The audit entry's locked key, the name and its major (`webhook.signature_rejected@1`). */
  readonly key: string;

  /**
   * The share of events written to the trail, from 0 to 1, when `AuditConfig.sampling` names none; absent, 1 (every
   * event). The counter always counts every event.
   */
  readonly sampleRate?: number;
}
