/**
 * Stackra file contract:
 * Purpose: `BLOCKS_KEYS`, the typed keys of this package's own words in `assets/lang/<locale>/blocks.json`
 *          (`blocks::assistant.*`, `blocks::answer.*`): the assistant widget's names, states, refusals, decisions and
 *          conversations, and the answer blocks' own words.
 * Boundary: keys only; the words live in the seven catalogues (ADR 0403). The product's own words (the assistant's
 *           name, greeting, starters and disclosure) come from its configuration, never from here (ADR 0538 decision
 *           31). A stand-in for the `#stackra/i18n` keys gen writes (STA-339).
 * Runtime: isomorphic
 * Governing contract: ADR 0080 (typed i18n keys); ADR 0231 (`<module>::<path>`); ADR 0403 (seven languages); ADR 0538
 *                     (decision 36).
 */
import { keys } from "@stackra/i18n";

/** The package's keys. */
export const BLOCKS_KEYS = keys({
  blocks: {
    assistant: [
      "name",
      "open",
      "pending",
      "you",
      "empty",
      "starters",
      "placeholder",
      "input",
      "disclaimer",
      "status_connecting",
      "status_streaming",
      "status_waiting_decision",
      "status_offline",
      "status_error",
      "status_closed",
      "answer_error",
      "part_not_shown",
      "send_empty",
      "send_too_long",
      "send_offline",
      "send_busy",
      "send_closed",
      "refused_unauthenticated",
      "refused_forbidden",
      "refused_thread_not_found",
      "refused_replay_gone",
      "refused_disabled",
      "refused_invalid_message",
      "refused_busy",
      "refused_rate_limited",
      "refused_over_budget",
      "refused_decision_expired",
      "refused_decision_used",
      "refused_mode_not_offered",
      "refused_write_failed",
      "file",
      "decision_approval",
      "decision_ask",
      "decision_plan",
      "decision_budget",
      "decision_named_approval",
      "amount",
      "conversations",
      "new_conversation",
      "yes",
      "no",
      "diff_change",
      "answer_done",
      "dictation_device_only",
    ],
    attachment: [
      "disabled",
      "empty",
      "kind_not_allowed",
      "too_large",
      "too_many",
      "content_mismatch",
      "image_too_large",
      "image_unreadable",
      "conversion_failed",
    ],
    answer: [
      "change_up",
      "change_down",
      "change_flat",
      "as_of",
      "key_figures",
      "table",
      "show_all",
      "records",
      "open",
      "timeline",
      "follow_ups",
      "draft_message",
      "draft_email",
      "draft_post",
      "draft_note",
      "to",
      "subject",
      "copy",
      "changes",
      "open_widget",
      "guide_start",
      "chart",
      "opens",
    ],
  },
});
