/**
 * Stackra file contract:
 * Purpose: `actionPressOf(item, host)`, what pressing an `answer.actions` item does: the host verb to call and the
 *          argument, plus the external host name to show beside an external link; `undefined` when the item must draw
 *          no button.
 * Boundary: pure; the web and native `AnswerActions` both call it, so the navigation and link rules are the same on
 *           web and phone: a navigate target opens only as an app path or an `https:` URL on `allowedOrigins`, a record
 *           only by a handle (`r1`), a page action only by a key the page offers now. A verb the host does not handle
 *           draws no button.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 21 and 22, amendment of 2026-12-05); ADR 0110 (decision 3).
 */
import { ANSWER_HANDLE_SCHEMA } from "@stackra/ai/contracts";

import { navigateTargetOf } from "#core/functions/navigate-target-of.function";

/** The host verbs an action may call. */
interface ActionHost {
  readonly openRecord?: ((handle: string) => void) | undefined;
  readonly navigate?: ((href: string) => void) | undefined;
  readonly allowedOrigins?: readonly string[] | undefined;
  readonly runPageAction?: ((key: string) => void) | undefined;
  readonly pageActions?: readonly string[] | undefined;
  readonly prompt?: ((text: string) => void) | undefined;
}

/**
 * The press of one action item.
 *
 * @param item - the item's action and target, from the model.
 * @param host - the host's verbs and allow-lists.
 * @returns the call to make and the external host to show, or `undefined` for no button.
 * @example
 * actionPressOf({ action: "navigate", target: "javascript:x" }, host); // undefined
 */
export function actionPressOf(
  item: {
    readonly action: "open_record" | "navigate" | "page_action" | "prompt";
    readonly target: string;
  },
  host: ActionHost,
): { readonly press: () => void; readonly external?: string } | undefined {
  const run = {
    open_record: host.openRecord,
    navigate: host.navigate,
    page_action: host.runPageAction,
    prompt: host.prompt,
  }[item.action];
  if (run === undefined) return undefined;
  if (item.action === "navigate") {
    const link = navigateTargetOf(item.target, host.allowedOrigins);
    if (link === undefined) return undefined;
    return {
      press: () => run(link.href),
      ...(link.external === undefined ? {} : { external: link.external }),
    };
  }
  if (item.action === "open_record" && !ANSWER_HANDLE_SCHEMA.safeParse(item.target).success)
    return undefined;
  if (item.action === "page_action" && !(host.pageActions ?? []).includes(item.target))
    return undefined;
  return { press: () => run(item.target) };
}
