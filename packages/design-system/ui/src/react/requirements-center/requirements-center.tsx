/**
 * Stackra file contract:
 * Purpose: the web `RequirementsCenter`: everything a member needs to publish its own app to the stores, on one
 *          screen. A segmented control picks the store (App Store, Google Play), the store's `RequirementsChecklist`
 *          shows its requirements with their state and next step, and a press on one opens its
 *          `RequirementStepsDrawer` with the guided steps, the attest form, the automatic check and the support
 *          button. It draws the four states: loading (placeholder rows), empty (the checklist's), error (with a
 *          retry) and ready.
 * Boundary: composes `SegmentedControl`, `RequirementsChecklist`, `RequirementStepsDrawer`, `EmptyState`, `ErrorState`
 *           and `Stack`;
 *           never fetches. The host loads `GET /app/requirements`, passes its `checklists`, wires the callbacks to the
 *           action routes and reloads after each; the open drawer follows the fresh copy of its requirement by id.
 *           Store names and every word are the `ui::requirements.*` catalogue's; the requirements' texts are picked
 *           in `locale`. The page's own `h1` is the host's.
 * Runtime: browser
 * Governing contract: ADR 0302 (decision 3); ADR 0545; STA-3735; WCAG 2.2 SC 1.3.1, 2.4.6.
 */
import type { ReactElement } from "react";
import { useState } from "react";

import type { RequirementStore } from "#contracts/enums/requirement-store.enum";
import { REQUIREMENTS_KEYS } from "#core/constants/requirements-keys.constant";
import { EmptyState } from "#react/empty-state/empty-state";
import { ErrorState } from "#react/error-state/error-state";
import { useUiText } from "#react/hooks/use-ui-text";
import { Stack } from "#react/layout/stack";
import type { RequirementsCenterProps } from "#react/requirements-center/requirements-center.props";
import { RequirementsChecklist } from "#react/requirements-checklist/requirements-checklist";
import { RequirementStepsDrawer } from "#react/requirement-steps-drawer/requirement-steps-drawer";
import { SegmentedControl } from "#react/segmented-control/segmented-control";

/** The catalogue keys of the Requirements Center words. */
const K = REQUIREMENTS_KEYS.ui.requirements;

/**
 * The Requirements Center: a checklist per store and the guided steps of each requirement.
 *
 * @example
 * <RequirementsCenter checklists={data.checklists} isLoading={isLoading} onStart={start} onAttest={attest} />
 */
export function RequirementsCenter({
  checklists,
  isLoading = false,
  isError = false,
  onRetry,
  store,
  defaultStore,
  onStoreChange,
  locale,
  headingLevel = 2,
  onStart,
  onAttest,
  onMarkWaiting,
  onComplete,
  onRunCheck,
  onContactSupport,
  ...rest
}: RequirementsCenterProps): ReactElement {
  const t = useUiText();
  const [held, setHeld] = useState<RequirementStore | undefined>(defaultStore);
  const [openId, setOpenId] = useState<string | null>(null);
  // The chosen store: the controlled one, else the held one, else the first checklist's; a store with no checklist
  // falls back to the first, so a stale choice never shows nothing.
  const wanted = store ?? held;
  const current = checklists.find((each) => each.store === wanted) ?? checklists[0];
  // The open requirement, looked up afresh in each render so the drawer shows the host's reloaded copy.
  const open = openId === null ? null : (current?.items.find((each) => each.id === openId) ?? null);

  const choose = (key: string) => {
    const next = checklists.find((each) => each.store === key)?.store;
    if (next === undefined) return;
    setHeld(next);
    setOpenId(null);
    onStoreChange?.(next);
  };

  if (isError)
    return (
      <div {...rest} data-slot="requirements-center">
        <ErrorState
          title={t(K.error_title)}
          description={t(K.error_description)}
          headingLevel={headingLevel}
          {...(onRetry === undefined ? {} : { retry: { label: t(K.retry), onPress: onRetry } })}
        />
      </div>
    );

  // Loaded, and the server lists no store at all: the scope has nothing to publish yet.
  if (!isLoading && checklists.length === 0)
    return (
      <div {...rest} data-slot="requirements-center">
        <EmptyState
          title={t(K.empty_title)}
          description={t(K.empty_description)}
          headingLevel={headingLevel}
        />
      </div>
    );

  return (
    <div {...rest} data-slot="requirements-center">
      <Stack gap="md">
        {checklists.length > 1 && current !== undefined ? (
          <SegmentedControl
            label={t(K.stores_label)}
            items={checklists.map((each) => ({
              id: each.store,
              label: t(K[`store_${each.store}`]),
            }))}
            selectedKey={current.store}
            onSelectionChange={choose}
          />
        ) : null}
        <RequirementsChecklist
          {...(current === undefined ? {} : { checklist: current })}
          isLoading={isLoading}
          headingLevel={headingLevel}
          {...(locale === undefined ? {} : { locale })}
          onSelect={setOpenId}
        />
      </Stack>
      <RequirementStepsDrawer
        item={open}
        items={current?.items ?? []}
        {...(locale === undefined ? {} : { locale })}
        onClose={() => setOpenId(null)}
        {...{ onStart, onAttest, onMarkWaiting, onComplete, onRunCheck, onContactSupport }}
      />
    </div>
  );
}
