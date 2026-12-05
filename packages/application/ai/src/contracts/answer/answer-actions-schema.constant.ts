/**
 * Stackra file contract:
 * Purpose: `ANSWER_ACTIONS_SCHEMA`, the props of `answer.actions`: up to four buttons that open a record, navigate,
 *          run a page action or send a prompt; anything that writes becomes a decision.
 * Boundary: a zod constant, the props of one catalogue block (`answer.actions`). The server validates them with
 *           `validateDocument` and resolves every value from a tool result before the block is sent; the model never
 *           types a final number, an id or markup. A `navigate` target must be a path on the app's own origin or an
 *           `https:` link (`isAppPath`, `isHttpsLink`), so the server drops a block that would run a script or leave
 *           the origin unseen.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 21 and 22); ADR 0110 (decision 4); the approved kit plan, section 8.2.
 */
import { z } from "zod";

import { ANSWER_LABEL_SCHEMA } from "#contracts/answer/answer-label-schema.constant";
import { isAppPath } from "#contracts/functions/is-app-path.function";
import { isHttpsLink } from "#contracts/functions/is-https-link.function";

/** The props of `answer.actions`. */
export const ANSWER_ACTIONS_SCHEMA = z.strictObject({
  items: z
    .array(
      z
        .strictObject({
          label: ANSWER_LABEL_SCHEMA,
          action: z.enum(["open_record", "navigate", "page_action", "prompt"]),
          target: z.string().min(1).max(500),
        })
        // A navigate target is a path on the app's own origin or an `https:` URL, never a scheme the browser runs
        // (`javascript:`, `data:`) or a host behind `//` or `/\`; the widget checks again against the host's allow-list.
        .refine(
          (item) =>
            item.action !== "navigate" || isAppPath(item.target) || isHttpsLink(item.target),
          {
            message: "a navigate target is an app path or an https link",
            path: ["target"],
          },
        ),
    )
    .min(1)
    .max(4),
});
