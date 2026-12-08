/**
 * Stackra file contract:
 * Purpose: `ReportReason`, why a member reports an item: spam, harassment, hate, violence, sexual content, self-harm,
 *          misinformation, someone else's work, private information, or something else.
 * Boundary: an `Enum.of` value plus the type of the same name. Which reasons a surface offers is the host's choice
 *           (it may show a subset); the queue counts reports per reason. Labels are the derived i18n keys
 *           `moderation::enums.report_reason.<code>`.
 * Runtime: isomorphic
 * Governing contract: STA-3547 (content reports).
 */
import { Enum } from "@stackra/contracts";

/**
 * The report reasons.
 *
 * @example
 * await moderation.report({ target, reporterId, reason: ReportReason.Spam }, rules, now);
 */
export const ReportReason = Enum.of({
  /** Unwanted promotion, scams or repeated posts. */
  Spam: "spam",
  /** Bullying or harassment of a person. */
  Harassment: "harassment",
  /** Hate against a group of people. */
  Hate: "hate",
  /** Violence, threats or graphic content. */
  Violence: "violence",
  /** Sexual content. */
  Sexual: "sexual",
  /** Self-harm or suicide. */
  SelfHarm: "self_harm",
  /** False information presented as fact. */
  Misinformation: "misinformation",
  /** Someone else's work used without permission. */
  IntellectualProperty: "intellectual_property",
  /** A person's private information. */
  Privacy: "privacy",
  /** Anything else; the note says what. */
  Other: "other",
});

/** One of the codes above. */
export type ReportReason = Enum.Value<typeof ReportReason>;
