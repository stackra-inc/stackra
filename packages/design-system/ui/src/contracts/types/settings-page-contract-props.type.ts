/**
 * Stackra file contract:
 * Purpose: the props every runtime's `SettingsPage` takes: the full-page settings frame of one scope (a project, a
 *          workspace, an organisation). A side menu of grouped sections with a danger-zone group, slots for a scope
 *          switcher and a settings search above it, a content header (breadcrumb, title, History-style actions, a
 *          close button that Escape also presses), the current section's content, a footer note, and a sticky save
 *          bar that tracks dirty state and guards every way out of the page while changes wait for Save.
 * Boundary: types only. The page never holds the form's values or loads a section: the app says which section is
 *           current (or lets `hash` routing follow the URL fragment), whether the form is dirty, and what Save and
 *           Discard do. Every word arrives through props or the `ui` catalogue (`ui::settings_page.*`). The slots are
 *           nodes, so the page imports no switcher, search or breadcrumb of its own and an app may pass any of them.
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (decision 3); ADR 0303 (decisions 1, 5 and 7); ADR 0312 (one leave question); ADR 0317
 *          (page frames); ADR 0060 (right-to-left); WCAG 2.2 SC 1.3.1, 2.4.1, 2.4.8, 3.3.4, 4.1.2 and 4.1.3;
 *          STA-3855 (owner ruling 2026-12-09: project settings move to a full page; the dialog keeps You and
 *          Organisation).
 */
import type { ReactNode, Ref } from "react";

import type { SettingsPageRouting } from "#contracts/enums/settings-page-routing.enum";
import type { LayoutBreakpointContractProps } from "#contracts/types/layout-breakpoint-contract-props.type";
import type { LeaveConfirmationHandle } from "#contracts/types/leave-confirmation-handle.type";
import type { SettingsPageGroup } from "#contracts/types/settings-page-group.type";

/** Props shared by the web and native `SettingsPage`. `collapseBelow` defaults to `md`. */
export interface SettingsPageContractProps extends LayoutBreakpointContractProps {
  // --- Sections and routing -------------------------------------------------------------------------------------
  /** The side menu: groups of sections, in order. The last group is usually the `danger` one. */
  readonly groups: readonly SettingsPageGroup[];
  /**
   * How a section becomes a link: `hash` (the default) makes it `#<id>` and the page follows the fragment, back and
   * forward buttons included; `route` follows each section's `href` through the app's router, and the app passes
   * the current section as `sectionId` from its route.
   */
  readonly routing?: SettingsPageRouting | undefined;
  /** The current section's id, when the app controls it (always in `route` routing). */
  readonly sectionId?: string | undefined;
  /** The first section shown when nothing else picks one (no `sectionId`, no matching fragment). Defaults to the first section. */
  readonly defaultSectionId?: string | undefined;
  /** Called with the new section's id once a change is allowed (the guard passed). */
  readonly onSectionChange?: ((sectionId: string) => void) | undefined;

  // --- Header ----------------------------------------------------------------------------------------------------
  /** The page's `h1`, usually the current section's name ("General"). */
  readonly title: string;
  /** One line under the title, for example what the section controls. */
  readonly description?: ReactNode;
  /** The trail slot at the top of the content, usually a `Breadcrumbs` ("Project / Settings / General"). */
  readonly breadcrumbs?: ReactNode;
  /** Actions at the end of the content header, before the close button, for example a "History" button. */
  readonly actions?: ReactNode;
  /** Closes the settings page; given, the page draws a close button and Escape presses it (through the guard). */
  readonly onClose?: (() => void) | undefined;
  /** The close button's accessible name. Defaults to the `ui` catalogue's "Close settings". */
  readonly closeLabel?: string | undefined;

  // --- Side column -----------------------------------------------------------------------------------------------
  /** The scope or project switcher above the menu, for example a `Select` of the person's projects. */
  readonly switcher?: ReactNode;
  /** The settings search above the menu, for example a `SearchField`. The app filters `groups` itself. */
  readonly search?: ReactNode;
  /** The spoken name of the side menu's `nav` landmark. Defaults to the `ui` catalogue's "Settings sections". */
  readonly navLabel?: string | undefined;
  /** The label of the section picker that replaces the menu at narrow widths. Defaults to the `ui` catalogue's "Section". */
  readonly sectionPickerLabel?: string | undefined;

  // --- Content ---------------------------------------------------------------------------------------------------
  /** The current section's content. */
  readonly children?: ReactNode;
  /** A muted note under the content, for example "Shared with the project's members.". */
  readonly footerNote?: ReactNode;

  // --- Dirty state and the save bar ------------------------------------------------------------------------------
  /** True while the current section holds unsaved changes: the save bar shows and every way out asks first. */
  readonly isDirty?: boolean | undefined;
  /** Saves the changes; a returned promise keeps Save busy. Left out, the page draws no save bar (settings that save at once). */
  readonly onSave?: (() => void | Promise<void>) | undefined;
  /** Drops the changes: called by Discard and when the person confirms leaving a dirty section. */
  readonly onDiscard?: (() => void) | undefined;
  /** True while a save runs that the bar did not start. */
  readonly isSaving?: boolean | undefined;
  /** True to refuse Save, for example while the form is invalid. */
  readonly isSaveDisabled?: boolean | undefined;
  /** The save bar's message. Defaults to the `ui` catalogue's "Changes wait for Save". */
  readonly saveMessage?: string | undefined;
  /** The save button's text. Defaults to the SaveBar's own "Save". */
  readonly saveLabel?: string | undefined;
  /** The discard button's text. Defaults to the SaveBar's own "Discard". */
  readonly discardLabel?: string | undefined;

  // --- The unsaved-changes guard ---------------------------------------------------------------------------------
  /**
   * The app's own leave question, resolving true to drop the changes. Left out, the page asks through its own
   * `LeaveConfirmation` with the words below.
   */
  readonly confirmLeave?: (() => boolean | Promise<boolean>) | undefined;
  /** The leave question. Defaults to the `ui` catalogue's "Discard unsaved changes?". */
  readonly leaveTitle?: string | undefined;
  /** What leaving costs. Defaults to the `ui` catalogue's sentence. */
  readonly leaveDescription?: string | undefined;
  /** The button that stays. Defaults to the `ui` catalogue's "Keep editing". */
  readonly stayLabel?: string | undefined;
  /** The button that leaves and drops the changes. Defaults to the `ui` catalogue's "Discard changes". */
  readonly leaveLabel?: string | undefined;
  /**
   * Receives the guard as a `LeaveConfirmationHandle`, so the app's router blocker (React Router's `useBlocker`, a
   * native `beforeRemove` listener) asks the same question before a route change the page did not start.
   */
  readonly ref?: Ref<LeaveConfirmationHandle> | undefined;
}
