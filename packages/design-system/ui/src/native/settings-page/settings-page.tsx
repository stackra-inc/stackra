/**
 * Stackra file contract:
 * Purpose: the native `SettingsPage`, the phone form of the full-page settings frame: one column with the `switcher`
 *          and `search` slots, a section picker (the platform's own select) in place of the side menu, the content
 *          header (breadcrumb slot, `actions` slot, close button), the page's heading, the current section's
 *          `children`, the `footerNote`, and the SaveBar ("Changes wait for Save") while `isDirty`.
 * Boundary: the same contract as the web page, drawn for a phone: a phone has no width for a side menu, so the picker
 *           is the menu at every size (`collapseBelow` is accepted and ignored), and there is no URL fragment, so
 *           `hash` routing keeps the section in state. In `route` routing a section's `href` goes to the app's
 *           navigate function through the nearest `RouterProvider` (`followHref`). Every section change and the close
 *           button ask first through one question while the page is dirty; the app's `beforeRemove` listener asks the
 *           same one through `ref`, which is how the hardware back button is guarded. Leaving calls `onDiscard`.
 * Runtime: react-native
 * Governing contract: ADR 0302 (decision 3); ADR 0303 (decisions 1, 5 and 7); ADR 0312; ADR 0060 (right-to-left);
 *          STA-3855 (owner ruling 2026-12-09).
 */
import {
  use,
  useImperativeHandle,
  useRef,
  useState,
  type ReactElement,
  type ReactNode,
} from "react";
import { View } from "react-native";

import type { LeaveConfirmationHandle } from "#contracts/types/leave-confirmation-handle.type";
import { SETTINGS_PAGE_KEYS } from "#core/constants/settings-page-keys.constant";
import { resolveSettingsSectionId } from "#core/functions/resolve-settings-section-id.function";
import { settingsSectionsOf } from "#core/functions/settings-sections-of.function";
import { useUiText } from "#react/hooks/use-ui-text";
import { Heading } from "#native/heading/heading";
import { IconButton } from "#native/icon-button/icon-button";
import { LeaveConfirmation } from "#native/leave-confirmation/leave-confirmation";
import { NativeSelect } from "#native/native-select/native-select";
import { followHref } from "#native/router-provider/follow-href.function";
import { RouterContext } from "#native/router-provider/router-context";
import { SaveBar } from "#native/save-bar/save-bar";
import type { SettingsPageProps } from "#native/settings-page/settings-page.props";
import { Text } from "#native/text/text";

/** The page's own words. */
const K = SETTINGS_PAGE_KEYS.ui.settings_page;

/** The developer warning when the system refuses a section's URL; it never carries the URL. */
const COULD_NOT_OPEN = "Settings section could not open its URL";

/** Discard when the app gave no handler. */
const NOTHING = () => {};

/** A node as the page can draw it: a string or number goes inside `Text`, any other node as it is. */
function textual(node: ReactNode, muted = false): ReactNode {
  return typeof node === "string" || typeof node === "number" ? (
    <Text {...(muted ? { tone: "muted" as const } : {})}>{node}</Text>
  ) : (
    node
  );
}

/** A full settings screen: section picker, header, content, footer note and a save bar that guards leaving. */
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
  navLabel: _navLabel,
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
  collapseBelow: _collapseBelow,
  ref,
  className,
  ...rest
}: SettingsPageProps): ReactElement {
  const t = useUiText();
  const navigate = use(RouterContext);
  const leave = useRef<LeaveConfirmationHandle>(null);
  const [own, setOwn] = useState<string | undefined>(undefined);
  const currentId = resolveSettingsSectionId(groups, [sectionId, own, defaultSectionId]);
  const sections = settingsSectionsOf(groups);

  const mayLeave = async (): Promise<boolean> => {
    if (!isDirty) return true;
    const ok = await (confirmLeave?.() ?? leave.current?.confirmLeave() ?? true);
    // Leaving drops the changes, so the next section (or screen) opens clean.
    if (ok) onDiscard?.();
    return ok;
  };

  // The app's `beforeRemove` listener asks the page's own question (and gets the discard) through this handle.
  useImperativeHandle(ref, () => ({ confirmLeave: mayLeave }));

  const go = async (id: string): Promise<void> => {
    if (id === currentId || !(await mayLeave())) return;
    setOwn(id);
    onSectionChange?.(id);
    const href = sections.find((section) => section.id === id)?.href;
    if (routing === "route" && href !== undefined) followHref(href, navigate, COULD_NOT_OPEN);
  };

  return (
    <View {...rest} className={["gap-4", className].filter(Boolean).join(" ")}>
      {textual(switcher)}
      {textual(search)}
      <NativeSelect
        label={sectionPickerLabel ?? t(K.section)}
        items={sections.map((section) => ({
          id: section.id,
          label: section.label,
          isDisabled: section.isDisabled,
        }))}
        value={currentId ?? null}
        onChange={(id) => {
          if (id !== null) void go(id);
        }}
      />
      {/* The content header: the trail at the start, the page's actions and the close button at the end. */}
      <View className="flex-row flex-wrap items-center justify-between gap-2">
        <View className="min-w-0 flex-1">{textual(breadcrumbs)}</View>
        <View className="flex-row items-center gap-2">
          {textual(actions)}
          {onClose === undefined ? null : (
            <IconButton
              icon="x"
              variant="ghost"
              size="sm"
              label={closeLabel ?? t(K.close)}
              onPress={() => {
                void mayLeave().then((ok) => {
                  if (ok) onClose();
                });
              }}
            />
          )}
        </View>
      </View>
      <View className="gap-1">
        <Heading level={1}>{title}</Heading>
        {description === undefined ? null : textual(description, true)}
      </View>
      <View className="gap-6">{textual(children)}</View>
      {footerNote === undefined ? null : textual(footerNote, true)}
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
      <LeaveConfirmation
        ref={leave}
        when={isDirty}
        title={leaveTitle ?? t(K.leave_title)}
        description={leaveDescription ?? t(K.leave_description)}
        stayLabel={stayLabel ?? t(K.keep_editing)}
        discardLabel={leaveLabel ?? t(K.discard)}
      />
    </View>
  );
}
