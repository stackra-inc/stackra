/**
 * Stackra file contract:
 * Purpose: the web `RequirementsChecklist`: one store's requirements on the house Card. The header names the store and
 *          says whether the app may be published there (a success "Ready to publish" or a warning "N required items
 *          left"); each requirement is a pressable row with its title, status chip, "Required" chip, next step, what
 *          blocks it and the usual wait. While it loads, placeholder rows show; with no requirements, an empty state.
 * Boundary: builds on `Card`, `ListItem`, `RequirementStatusChip`, `StatusBadge`, `Chip`, `Skeleton`, `EmptyState`,
 *           `Stack`, `Text` and `VisuallyHidden`; only draws and reports a press through `onSelect`. The
 *           requirements' own texts are picked in `locale` (the provider's by default); every other word is the
 *           `ui::requirements.*` catalogue's, the store's name too. Layout is logical, so it mirrors in Arabic.
 * Runtime: browser
 * Governing contract: ADR 0302 (decision 3); ADR 0313 (list rows); STA-3735; WCAG 2.2 SC 1.3.1, 1.4.1, 4.1.2.
 */
import type { ReactElement } from "react";
import { use } from "react";

import type { HeadingLevel } from "#contracts/enums/heading-level.enum";
import { REQUIREMENTS_KEYS } from "#core/constants/requirements-keys.constant";
import { localizedTextOf } from "#core/functions/localized-text-of.function";
import { requirementNotesOf } from "#core/functions/requirement-notes-of.function";
import { Card } from "#react/card/card";
import { Chip } from "#react/chip/chip";
import { DesignSystemContext } from "#react/design-system-provider/design-system-context";
import { EmptyState } from "#react/empty-state/empty-state";
import { useUiText } from "#react/hooks/use-ui-text";
import { Stack } from "#react/layout/stack";
import { ListItem } from "#react/list/list-item";
import { RequirementStatusChip } from "#react/requirement-status-chip/requirement-status-chip";
import type { RequirementsChecklistProps } from "#react/requirements-checklist/requirements-checklist.props";
import { Skeleton } from "#react/skeleton/skeleton";
import { StatusBadge } from "#react/status-badge/status-badge";
import { Text } from "#react/text/text";
import { VisuallyHidden } from "#react/visually-hidden/visually-hidden";

/** The catalogue keys of the Requirements Center words. */
const K = REQUIREMENTS_KEYS.ui.requirements;

/** How many placeholder rows stand for the requirements while they load. */
const LOADING_ROWS = 4;

/**
 * One store's checklist of requirements.
 *
 * @example
 * <RequirementsChecklist checklist={appStore} onSelect={(id) => setOpenId(id)} />
 */
export function RequirementsChecklist({
  checklist,
  isLoading = false,
  locale,
  headingLevel = 2,
  onSelect,
  ...rest
}: RequirementsChecklistProps): ReactElement {
  const t = useUiText();
  // The provider's locale is read on every render (a hook), then the caller's `locale` wins over it.
  const provided = use(DesignSystemContext)?.locale;
  const active = locale ?? provided ?? "en";
  const store = checklist === undefined ? undefined : t(K[`store_${checklist.store}`]);
  const items = checklist?.items ?? [];
  const isBusy = isLoading || checklist === undefined;
  // The empty state's heading sits one level under the store's, capped at h6.
  const innerLevel = Math.min(headingLevel + 1, 6) as HeadingLevel;

  return (
    <Card
      {...rest}
      data-slot="requirements-checklist"
      role="region"
      aria-label={store === undefined ? t(K.loading) : t(K.checklist_label, { store })}
      aria-busy={isBusy}
    >
      <Card.Header className="flex-row flex-wrap items-center justify-between gap-3">
        {store === undefined ? (
          <Skeleton className="h-6 w-40" />
        ) : (
          <Card.Title level={headingLevel}>{store}</Card.Title>
        )}
        {checklist === undefined || isLoading ? null : checklist.ready ? (
          <StatusBadge tone="success" size="sm">
            {t(K.ready)}
          </StatusBadge>
        ) : (
          <StatusBadge tone="warning" size="sm">
            {t(K.left, { count: checklist.missing.length })}
          </StatusBadge>
        )}
      </Card.Header>
      <Card.Content>
        {isBusy ? (
          <Stack gap="sm">
            <VisuallyHidden>{t(K.loading)}</VisuallyHidden>
            {Array.from({ length: LOADING_ROWS }, (_, index) => (
              <Skeleton key={index} className="h-14 w-full" />
            ))}
          </Stack>
        ) : items.length === 0 ? (
          <EmptyState
            title={t(K.empty_title)}
            description={t(K.empty_description)}
            headingLevel={innerLevel}
          />
        ) : (
          <ul className="grid divide-y divide-separator">
            {items.map((item) => {
              const title = localizedTextOf(item.title, active);
              const notes = requirementNotesOf(item, items, active, t);
              return (
                <ListItem
                  key={item.id}
                  data-requirement={item.id}
                  title={title}
                  // No `label`: the row is named by all of its visible text (title, next step, chips), since a
                  // name of the title alone leaves visible words out of it (WCAG 2.5.3, axe's
                  // label-content-name-mismatch).
                  // A pressable row is a button, which holds phrasing content only: every line is a span.
                  description={
                    <>
                      {notes.nextStep === null ? null : (
                        <Text type="small" tone="muted" elementType="span" className="block">
                          {notes.nextStep}
                        </Text>
                      )}
                      {notes.blockedBy === null ? null : (
                        <Text type="small" tone="warning" elementType="span" className="block">
                          {notes.blockedBy}
                        </Text>
                      )}
                      {notes.wait === null ? null : (
                        <Text type="caption" tone="muted" elementType="span" className="block">
                          {notes.wait}
                        </Text>
                      )}
                    </>
                  }
                  endContent={
                    <span className="flex flex-wrap items-center justify-end gap-1">
                      {item.required ? (
                        <Chip size="sm" variant="tertiary">
                          {t(K.required)}
                        </Chip>
                      ) : null}
                      <RequirementStatusChip status={item.status} />
                    </span>
                  }
                  hasChevron={onSelect !== undefined}
                  {...(onSelect === undefined ? {} : { onPress: () => onSelect(item.id) })}
                />
              );
            })}
          </ul>
        )}
      </Card.Content>
    </Card>
  );
}
