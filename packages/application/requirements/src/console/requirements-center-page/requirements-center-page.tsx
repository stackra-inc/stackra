/**
 * Stackra file contract:
 * Purpose: `RequirementsCenterPage`, the console page of the Requirements Center: it loads the member's checklists and
 *          renders `@stackra/ui`'s `RequirementsCenter`, wiring each part's action to its endpoint and reloading after
 *          every change, so the statuses, blockers and next steps are always the server's.
 * Boundary: a page only: no business rule here (the server decides every move); the parts draw loading, empty, error
 *           with retry and ready, and show a failed action in their own words. Web only (the console line); a native
 *           host renders `@stackra/ui/native`'s `RequirementsCenter` with the same callbacks.
 * Runtime: browser
 * Governing contract: STA-3735 ("a Requirements Center console surface"); ADR 0545 (owner answer 3).
 */
import { RequirementsCenter } from "@stackra/ui/react";
import { type ReactElement, useCallback, useEffect, useState } from "react";

import type { RequirementsCenterPageProps } from "#console/requirements-center-page/requirements-center-page.props";
import type { StoreChecklist } from "#core/types/store-checklist.type";

/** What the page holds between loads. */
type PageState = {
  readonly checklists: readonly StoreChecklist[];
  readonly isLoading: boolean;
  readonly isError: boolean;
};

/**
 * Loads the checklists into the page's state once the answer arrives (never synchronously); an error keeps the last
 * checklists and shows the retry. `isLive` drops an answer that arrives after the page left.
 */
function loadInto(
  api: RequirementsCenterPageProps["api"],
  setState: (update: (previous: PageState) => PageState) => void,
  isLive: () => boolean,
): void {
  api
    .list()
    .then(({ checklists }) => {
      if (isLive()) setState(() => ({ checklists, isLoading: false, isError: false }));
    })
    .catch(() => {
      if (isLive()) setState((previous) => ({ ...previous, isLoading: false, isError: true }));
    });
}

/**
 * The page under `/requirements`.
 *
 * @example
 * shell.route({ path: "requirements", element: <RequirementsCenterPage api={api} locale={locale} /> });
 */
export function RequirementsCenterPage({ api, locale }: RequirementsCenterPageProps): ReactElement {
  const [state, setState] = useState<PageState>({
    checklists: [],
    isLoading: true,
    isError: false,
  });

  // The first load, and a fresh one whenever the client changes.
  useEffect(() => {
    let live = true;
    loadInto(api, setState, () => live);
    return () => {
      live = false;
    };
  }, [api]);

  /** Reloads after a retry or an action. */
  const reload = useCallback(() => loadInto(api, setState, () => true), [api]);

  /** Runs one action, then reloads; the part shows a failure, so the error reaches it unchanged. */
  const then =
    <A extends unknown[], R>(action: (...args: A) => Promise<R>) =>
    async (...args: A): Promise<R> => {
      const result = await action(...args);
      reload();
      return result;
    };

  return (
    <RequirementsCenter
      checklists={state.checklists}
      isLoading={state.isLoading}
      isError={state.isError}
      onRetry={reload}
      locale={locale}
      headingLevel={2}
      onStart={then(api.start)}
      onAttest={then(api.attest)}
      onMarkWaiting={then(api.wait)}
      onComplete={then(api.complete)}
      onRunCheck={then(api.check)}
      onContactSupport={then(api.support)}
    />
  );
}
