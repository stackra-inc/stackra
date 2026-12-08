/**
 * Stackra file contract:
 * Purpose: the native `RequirementsChecklist`: one store's requirements on the house Card. The header names the store
 *          and says whether the app may be published there (a success "Ready to publish" or a warning "N required
 *          items left"); each requirement is a pressable ListGroup row with its title, status chip, "Required" chip,
 *          next step, what blocks it and the usual wait. While it loads, placeholder rows show; with no requirements,
 *          an empty state.
 * Boundary: builds on `Card`, HeroUI Native's `ListGroup` with the house `ListItem`, `RequirementStatusChip`,
 *           `StatusBadge`, `Chip`, `Skeleton`, `EmptyState`, `Stack` and `VisuallyHidden`; only draws and reports a
 *           press through `onSelect`. The row's notes are one text (a ListGroup description is a single Text), one
 *           line each. The requirements' own texts are picked in `locale` (the provider's by default); every other word
 *           is the `ui::requirements.*` catalogue's. Rows follow the reading direction, so they mirror in Arabic.
 * Runtime: react-native
 * Governing contract: ADR 0302 (decision 3); ADR 0313 (list rows); STA-3735; WCAG 2.2 SC 1.4.1, 4.1.2.
 */
import type { ReactElement } from "react";
import { use } from "react";
import { ListGroup } from "heroui-native";
import { View } from "react-native";

import type { HeadingLevel } from "#contracts/enums/heading-level.enum";
import { REQUIREMENTS_KEYS } from "#core/constants/requirements-keys.constant";
import { localizedTextOf } from "#core/functions/localized-text-of.function";
import { requirementNotesOf } from "#core/functions/requirement-notes-of.function";
import { useUiText } from "#react/hooks/use-ui-text";
import { Card } from "#native/card/card";
import { Chip } from "#native/chip/chip";
import { DesignSystemContext } from "#native/design-system-provider/design-system-context";
import { EmptyState } from "#native/empty-state/empty-state";
import { Stack } from "#native/layout/stack";
import { ListItem } from "#native/list/list-item";
import { RequirementStatusChip } from "#native/requirement-status-chip/requirement-status-chip";
import type { RequirementsChecklistProps } from "#native/requirements-checklist/requirements-checklist.props";
import { Skeleton } from "#native/skeleton/skeleton";
import { StatusBadge } from "#native/status-badge/status-badge";
import { VisuallyHidden } from "#native/visually-hidden/visually-hidden";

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
      accessibilityLabel={store === undefined ? t(K.loading) : t(K.checklist_label, { store })}
      accessibilityState={{ busy: isBusy }}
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
          <ListGroup>
            {items.map((item) => {
              const title = localizedTextOf(item.title, active);
              const notes = requirementNotesOf(item, items, active, t);
              // One line per note, in one Text: a ListGroup description holds text only.
              const description = [notes.nextStep, notes.blockedBy, notes.wait]
                .filter((line): line is string => line !== null)
                .join("\n");
              return (
                <ListItem
                  key={item.id}
                  testID={`requirement-${item.id}`}
                  title={title}
                  label={title}
                  {...(description === "" ? {} : { description })}
                  endContent={
                    <View className="flex-row flex-wrap items-center justify-end gap-1">
                      {item.required ? (
                        <Chip size="sm" variant="tertiary">
                          {t(K.required)}
                        </Chip>
                      ) : null}
                      <RequirementStatusChip status={item.status} />
                    </View>
                  }
                  hasChevron={onSelect !== undefined}
                  {...(onSelect === undefined ? {} : { onPress: () => onSelect(item.id) })}
                />
              );
            })}
          </ListGroup>
        )}
      </Card.Content>
    </Card>
  );
}
