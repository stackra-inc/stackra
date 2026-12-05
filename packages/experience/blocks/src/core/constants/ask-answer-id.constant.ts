/**
 * Stackra file contract:
 * Purpose: `ASK_ANSWER_ID`, the id of the one question a `QuestionnaireCard` shows for an ask, so the reply is read back
 *          from the same key it was asked under.
 * Boundary: a constant; `askQuestionOf` names the question with it and `askReplyOf` reads the answer by it.
 * Runtime: isomorphic
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); ADR 0538 (decision 18).
 */

/** The id of the card's one question. */
export const ASK_ANSWER_ID = "answer";
