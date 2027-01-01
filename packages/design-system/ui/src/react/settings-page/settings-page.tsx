/**
 * Stackra file contract:
 * Purpose: the web `SettingsPage`, the full-page settings frame of one scope (a project's settings, opened from the
 *          project rather than from the Settings dialog, which keeps only You and Organisation). From `collapseBelow`
 *          (default `md`) up: a 16 rem side column with the `switcher` and `search` slots over a grouped side menu
 *          (`nav` landmark, `aria-current` on the current section, a danger-zone group in the danger colour), beside
 *          the content: the breadcrumb slot, the `actions` slot and a close button (Escape presses it), the page's
 *          `h1`, the current section's `children`, the `footerNote`, and a sticky SaveBar ("Changes wait for Save")
 *          while `isDirty`. Below the breakpoint the menu gives way to a section picker (a native select) at the top
 *          of the content. Sections are deep links: `#<id>` fragments in `hash` routing, the app's routes in `route`
 *          routing, and the back button moves between them.
 * Boundary: a composition of house parts (SaveBar, LeaveConfirmation, NativeSelect, IconButton, Heading, Text,
 *           Cluster) on a CSS grid of theme tokens: HeroUI has no settings page, so this is the documented adapted
 *           form. Router-free: links reach the router through the nearest `RouterProvider`, and the app owns the route.
 *           Every way out of a dirty section (a menu entry, the picker, the back button in `hash` routing, the close
 *           button, Escape, a tab close) asks first through one question; the app's own router blocker asks the same
 *           one through `ref`. The page holds no form values. The side menu comes first in the document, so the tab
 *           order is switcher, search, menu, then content in every width; the grid mirrors in right-to-left with no
 *           `rtl:` class. Words come through props, else the `ui` catalogue (`ui::settings_page.*`).
 * Runtime: browser
 * Governing contract: ADR 0302 (decisions 3 and 5); ADR 0303 (decisions 1, 5 and 7); ADR 0312; ADR 0317 (decisions 1,
 *          3 and 6); ADR 0060 (right-to-left); WCAG 2.2 SC 1.3.1, 1.3.2, 1.4.10, 2.1.1, 2.4.1, 2.4.8, 3.3.4, 4.1.2 and
 *          4.1.3; STA-3855 (owner ruling 2026-12-09).
 */
import { cn } from "@heroui/react";
import { useImperativeHandle, useRef, type ReactElement } from "react";

import type { LeaveConfirmationHandle } from "#contracts/types/leave-confirmation-handle.type";
import { SETTINGS_PAGE_CLASS_NAME } from "#core/constants/settings-page-class-name.constant";
import { SETTINGS_PAGE_KEYS } from "#core/constants/settings-page-keys.constant";
import { settingsSectionsOf } from "#core/functions/settings-sections-of.function";
import { Heading } from "#react/heading/heading";
import { useUiText } from "#react/hooks/use-ui-text";
import { IconButton } from "#react/icon-button/icon-button";
import { Cluster } from "#react/layout/cluster";
import { LeaveConfirmation } from "#react/leave-confirmation/leave-confirmation";
import { NativeSelect } from "#react/native-select/native-select";
import { SaveBar } from "#react/save-bar/save-bar";
import { SettingsPageNav } from "#react/settings-page/settings-page-nav";
import type { SettingsPageProps } from "#react/settings-page/settings-page.props";
import { useSettingsPageState } from "#react/settings-page/use-settings-page-state";
import { Text } from "#react/text/text";

/** The page's own words. */
const K = SETTINGS_PAGE_KEYS.ui.settings_page;

/** Discard when the app gave no handler: the bar still needs one, and the app then owns resetting elsewhere. */
const NOTHING = () => {};

/**
 * A full settings page: grouped side menu, header, content, footer note and a save bar that guards leaving.
 *
 * @example
 * <SettingsPage
 *   groups={groups}
 *   title={t("general")}
 *   breadcrumbs={<Breadcrumbs items={trail} />}
 *   isDirty={form.isDirty}
 *   onSave={form.submit}
 *   onDiscard={form.reset}
 *   onClose={() => navigate(projectHome)}
 *   footerNote={t("shared_with_members")}
 * >
 *   <GeneralSettings form={form} />
 * </SettingsPage>
 */
export function SettingsPage({
  groups,
  routing = "hash",
  sectionId,
  defaultSectionId,
  onSectionChange,
  title,
  description,
  breadcrumbs,
  actions,
  onClose,
  closeLabel,
  switcher,
  search,
  navLabel,
  sectionPickerLabel,
  children,
  footerNote,
  isDirty = false,
  onSave,
  onDiscard,
  isSaving,
  isSaveDisabled,
  saveMessage,
  saveLabel,
  discardLabel,
  confirmLeave,
  leaveTitle,
  leaveDescription,
  stayLabel,
  leaveLabel,
  collapseBelow = "md",
  ref,
  className,
  ...rest
}: SettingsPageProps): ReactElement {
  const t = useUiText();
  const classes = SETTINGS_PAGE_CLASS_NAME[collapseBelow];
  const leave = useRef<LeaveConfirmationHandle>(null);
  const state = useSettingsPageState({
    groups,
    routing,
    sectionId,
    defaultSectionId,
    onSectionChange,
    isDirty,
    onDiscard,
    confirmLeave,
    onClose,
    leave,
  });

  // The app's router blocker asks the page's own question (and gets the discard) through this handle.
  useImperativeHandle(ref, () => ({ confirmLeave: state.mayLeave }), [state.mayLeave]);

  const pickerItems = settingsSectionsOf(groups).map((section) => ({
    id: section.id,
    label: section.label,
    isDisabled: section.isDisabled,
  }));

  return (
    <div {...rest} data-slot="settings-page" className={cn(classes.frame, className)}>
      {/* The side column: switcher and search at every width, the menu only from the breakpoint up. */}
      <div data-slot="settings-page-side" className={classes.side}>
        {switcher}
        {search}
        <SettingsPageNav
          groups={groups}
          currentId={state.currentId}
          routing={routing}
          label={navLabel ?? t(K.label)}
          className={classes.nav}
          onEntryClick={state.onEntryClick}
          onLinkRef={state.onLinkRef}
        />
      </div>

      <div data-slot="settings-page-content" className="flex min-w-0 flex-col gap-4">
        {/* Below the breakpoint the menu is hidden and this picker stands in for it, through the same guard. */}
        <div data-slot="settings-page-picker" className={classes.picker}>
          <NativeSelect
            label={sectionPickerLabel ?? t(K.section)}
            items={pickerItems}
            value={state.currentId ?? null}
            onChange={(id) => {
              if (id !== null) void state.go(id);
            }}
          />
        </div>

        {/* The content header: the trail at the start, the page's actions and the close button at the end. Escape is
            handled by the page itself (not a registered shortcut), so a field or an open overlay keeps the key. */}
        <Cluster justify="between" align="center" gap="sm">
          <div className="min-w-0 flex-1">{breadcrumbs}</div>
          <Cluster gap="sm" isSingleLine>
            {actions}
            {onClose === undefined ? null : (
              <IconButton
                icon="x"
                variant="ghost"
                size="sm"
                label={closeLabel ?? t(K.close)}
                onPress={() => void state.close()}
              />
            )}
          </Cluster>
        </Cluster>

        <div className="grid gap-1">
          <Heading level={1}>{title}</Heading>
          {description === undefined ? null : <Text tone="muted">{description}</Text>}
        </div>

        <div data-slot="settings-page-body" className="flex min-w-0 flex-col gap-6">
          {children}
        </div>

        {footerNote === undefined ? null : (
          <Text type="small" tone="muted" data-slot="settings-page-footer">
            {footerNote}
          </Text>
        )}

        {onSave === undefined ? null : (
          <SaveBar
            isDirty={isDirty}
            onSave={onSave}
            onDiscard={onDiscard ?? NOTHING}
            isSaving={isSaving}
            isSaveDisabled={isSaveDisabled}
            message={saveMessage ?? t(K.pending)}
            saveLabel={saveLabel}
            discardLabel={discardLabel}
          />
        )}
      </div>

      <LeaveConfirmation
        ref={leave}
        when={isDirty}
        title={leaveTitle ?? t(K.leave_title)}
        description={leaveDescription ?? t(K.leave_description)}
        stayLabel={stayLabel ?? t(K.keep_editing)}
        discardLabel={leaveLabel ?? t(K.discard)}
      />
    </div>
  );
}
