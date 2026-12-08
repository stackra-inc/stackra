/**
 * Stackra file contract:
 * Purpose: the native `RequirementsCenter`: everything a member needs to publish its own app to the stores, on one
 *          screen. A segmented control picks the store (App Store, Google Play), the store's `RequirementsChecklist`
 *          shows its requirements with their state and next step, and a press on one opens its
 *          `RequirementStepsDrawer` sheet with the guided steps, the attest form, the automatic check and the support
 *          button. It draws the four states: loading (placeholder rows), empty, error (with a retry) and ready.
 * Boundary: the web centre's contract and behaviour on the native `SegmentedControl`, `RequirementsChecklist`,
 *           `RequirementStepsDrawer`, `EmptyState` and `ErrorState`; never fetches. The host loads
 *           `GET /app/requirements`, passes its `checklists`, wires the callbacks and reloads after each; the open sheet
 *           follows the fresh copy of its requirement by id. Store names and every word are the `ui::requirements.*`
 *           catalogue's.
 * Runtime: react-native
 * Governing contract: ADR 0302 (decision 3); ADR 0545; STA-3735.
 */
import type { ReactElement } from "react";
import { useState } from "react";
import { View } from "react-native";

import type { RequirementStore } from "#contracts/enums/requirement-store.enum";
import { REQUIREMENTS_KEYS } from "#core/constants/requirements-keys.constant";
import { useUiText } from "#react/hooks/use-ui-text";
import { EmptyState } from "#native/empty-state/empty-state";
import { ErrorState } from "#native/error-state/error-state";
import type { RequirementsCenterProps } from "#native/requirements-center/requirements-center.props";
import { RequirementsChecklist } from "#native/requirements-checklist/requirements-checklist";
import { RequirementStepsDrawer } from "#native/requirement-steps-drawer/requirement-steps-drawer";
import { SegmentedControl } from "#native/segmented-control/segmented-control";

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
  className,
  ...rest
}: RequirementsCenterProps): ReactElement {
  const t = useUiText();
  const [held, setHeld] = useState<RequirementStore | undefined>(defaultStore);
  const [openId, setOpenId] = useState<string | null>(null);
  // The chosen store: the controlled one, else the held one, else the first checklist's.
  const wanted = store ?? held;
  const current = checklists.find((each) => each.store === wanted) ?? checklists[0];
  // The open requirement, looked up afresh in each render so the sheet shows the host's reloaded copy.
  const open = openId === null ? null : (current?.items.find((each) => each.id === openId) ?? null);
  const classes = ["gap-4", className ?? ""].filter(Boolean).join(" ");

  const choose = (key: string) => {
    const next = checklists.find((each) => each.store === key)?.store;
    if (next === undefined) return;
    setHeld(next);
    setOpenId(null);
    onStoreChange?.(next);
  };

  if (isError)
    return (
      <View {...rest} className={classes}>
        <ErrorState
          title={t(K.error_title)}
          description={t(K.error_description)}
          headingLevel={headingLevel}
          {...(onRetry === undefined ? {} : { retry: { label: t(K.retry), onPress: onRetry } })}
        />
      </View>
    );

  // Loaded, and the server lists no store at all: the scope has nothing to publish yet.
  if (!isLoading && checklists.length === 0)
    return (
      <View {...rest} className={classes}>
        <EmptyState
          title={t(K.empty_title)}
          description={t(K.empty_description)}
          headingLevel={headingLevel}
        />
      </View>
    );

  return (
    <View {...rest} className={classes}>
      {checklists.length > 1 && current !== undefined ? (
        <SegmentedControl
          label={t(K.stores_label)}
          items={checklists.map((each) => ({
            id: each.store,
            label: t(K[`store_${each.store}`]),
          }))}
          selectedKey={current.store}
          onSelectionChange={choose}
          isFullWidth
        />
      ) : null}
      <RequirementsChecklist
        {...(current === undefined ? {} : { checklist: current })}
        isLoading={isLoading}
        headingLevel={headingLevel}
        {...(locale === undefined ? {} : { locale })}
        onSelect={setOpenId}
      />
      <RequirementStepsDrawer
        item={open}
        items={current?.items ?? []}
        {...(locale === undefined ? {} : { locale })}
        onClose={() => setOpenId(null)}
        {...{ onStart, onAttest, onMarkWaiting, onComplete, onRunCheck, onContactSupport }}
      />
    </View>
  );
}
