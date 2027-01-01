/**
 * Stackra file contract:
 * Purpose: `useSettingsPageState`, the behaviour of the web `SettingsPage` without its drawing: which section is
 *          current (the app's `sectionId`, else the URL fragment in `hash` routing, else the default), how a section
 *          change is made (a held-back link click, the narrow-width picker, the back button), and the unsaved-changes
 *          guard every way out passes through (`mayLeave`), including the close button and Escape.
 * Boundary: internal to `settings-page/`; no entry exports it. It reads `window.location` and `window.history` only in
 *           `hash` routing, and only in effects and event handlers, so a server render draws the default section and
 *           the fragment wins on the client right after mount. In `route` routing it never touches the URL: a change
 *           follows the section's link through the app's `RouterProvider` (by clicking the menu's own link element,
 *           kept in `links`), and the app reads its route back into `sectionId`. Leaving a dirty section calls
 *           `onDiscard` once the person agrees, so the next section opens clean.
 * Runtime: browser
 * Governing contract: ADR 0303 (decisions 1 and 5: router-free); ADR 0312 (one leave question); WCAG 2.2 SC 3.3.4;
 *          STA-3855 (deep-linkable sections, back button, unsaved-changes guard on navigation).
 */
import {
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  type MouseEvent,
  type RefObject,
} from "react";

import type { LeaveConfirmationHandle } from "#contracts/types/leave-confirmation-handle.type";
import type { SettingsPageContractProps } from "#contracts/types/settings-page-contract-props.type";
import type { SettingsPageSection } from "#contracts/types/settings-page-section.type";
import type { SettingsPageState } from "#react/settings-page/settings-page-state.type";
import { resolveSettingsSectionId } from "#core/functions/resolve-settings-section-id.function";
import { settingsSectionIdOfHash } from "#core/functions/settings-section-id-of-hash.function";

/** What the page hands the hook. */
type Options = Pick<
  SettingsPageContractProps,
  | "groups"
  | "routing"
  | "sectionId"
  | "defaultSectionId"
  | "onSectionChange"
  | "isDirty"
  | "onDiscard"
  | "confirmLeave"
  | "onClose"
> & {
  /** The page's own `LeaveConfirmation`, asked when the app gives no `confirmLeave`. */
  readonly leave: RefObject<LeaveConfirmationHandle | null>;
};

/** The URL fragment of a section id. */
function fragmentOf(id: string): string {
  return `#${encodeURIComponent(id)}`;
}

/** True for a click that opens the link elsewhere (a new tab or window), which leaves this page as it is. */
function opensElsewhere(event: MouseEvent<HTMLElement>): boolean {
  return event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey;
}

/** Elements Escape belongs to before it reaches the page: fields, editors and open overlays or popups. */
const OWNS_ESCAPE =
  'input, textarea, select, [contenteditable=""], [contenteditable="true"], [role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"]';

/** The behaviour of a settings page. */
export function useSettingsPageState({
  groups,
  routing = "hash",
  sectionId,
  defaultSectionId,
  onSectionChange,
  isDirty = false,
  onDiscard,
  confirmLeave,
  onClose,
  leave,
}: Options): SettingsPageState {
  const [own, setOwn] = useState<string | undefined>(undefined);
  const currentId = resolveSettingsSectionId(groups, [sectionId, own, defaultSectionId]);
  // The link elements by section id, and the one link a passed guard is following, which its click lets through.
  const links = useRef(new Map<string, HTMLAnchorElement>());
  const following = useRef<string | null>(null);
  // True while the leave question is open, so a second trigger (a double press, Escape) never opens a second one.
  const asking = useRef(false);

  const select = (id: string) => {
    setOwn(id);
    onSectionChange?.(id);
  };

  const mayLeave = async (): Promise<boolean> => {
    if (!isDirty) return true;
    if (asking.current) return false;
    asking.current = true;
    try {
      const ok = await (confirmLeave?.() ?? leave.current?.confirmLeave() ?? true);
      // Leaving drops the changes, so the next section (or page) opens clean.
      if (ok) onDiscard?.();
      return ok;
    } finally {
      asking.current = false;
    }
  };

  const go = async (id: string): Promise<void> => {
    if (id === currentId) return;
    if (!(await mayLeave())) return;
    if (routing === "hash") {
      // A new history entry, so the back button returns to the section before; `pushState` fires no `hashchange`.
      window.history.pushState(window.history.state, "", fragmentOf(id));
      select(id);
      return;
    }
    const link = links.current.get(id);
    if (link === undefined || !link.hasAttribute("href")) {
      // A `route` section with no link changes by press only; the app routes from `onSectionChange` if it wants to.
      select(id);
      return;
    }
    // Follow the menu's own link, so the app's `RouterProvider` routes it exactly as a click would.
    following.current = id;
    link.click();
  };

  const onEntryClick = (section: SettingsPageSection, event: MouseEvent<HTMLElement>) => {
    if (section.isDisabled === true || opensElsewhere(event)) return;
    if (following.current === section.id) {
      // The click `go` made after the guard passed: let React Aria hand it to the router.
      following.current = null;
      select(section.id);
      return;
    }
    if (routing === "route" && !isDirty) {
      // Nothing to lose: the click goes on to the router untouched.
      select(section.id);
      return;
    }
    // Hash routing always takes over the click (so a router never sees `#id`), and a dirty page asks first.
    event.preventDefault();
    void go(section.id);
  };

  const onLinkRef = (id: string, element: HTMLAnchorElement | null) => {
    if (element === null) links.current.delete(id);
    else links.current.set(id, element);
  };

  const close = async (): Promise<void> => {
    if (onClose !== undefined && (await mayLeave())) onClose();
  };

  // Hash routing: the fragment picks the section on load, and on back, forward or a hand-edited URL.
  const onFragment = useEffectEvent(() => {
    const target =
      settingsSectionIdOfHash(window.location.hash, groups) ??
      resolveSettingsSectionId(groups, [defaultSectionId]);
    if (target === undefined || target === currentId) return;
    if (!isDirty) {
      select(target);
      return;
    }
    // The browser already moved; staying means putting the current section's fragment back as a new entry.
    const stay = currentId;
    void mayLeave().then((ok) => {
      if (ok) select(target);
      else if (stay !== undefined)
        window.history.pushState(window.history.state, "", fragmentOf(stay));
    });
  });
  useEffect(() => {
    if (routing !== "hash") return undefined;
    // oxlint-disable-next-line react/set-state-in-effect -- reason: the URL fragment is outside React and is read only after mount, so a server render and the first client render agree
    onFragment();
    const listener = () => onFragment();
    window.addEventListener("hashchange", listener);
    return () => window.removeEventListener("hashchange", listener);
  }, [routing]);

  // Escape closes the page (through the guard), unless a field, an editor or an open overlay owns the key.
  const onEscape = useEffectEvent((event: KeyboardEvent) => {
    if (event.key !== "Escape" || event.defaultPrevented || event.isComposing) return;
    if (event.target instanceof Element && event.target.closest(OWNS_ESCAPE) !== null) return;
    if (document.querySelector('[role="dialog"], [role="alertdialog"]') !== null) return;
    void close();
  });
  const hasClose = onClose !== undefined;
  useEffect(() => {
    if (!hasClose) return undefined;
    const listener = (event: KeyboardEvent) => onEscape(event);
    document.addEventListener("keydown", listener);
    return () => document.removeEventListener("keydown", listener);
  }, [hasClose]);

  return { currentId, go, mayLeave, onEntryClick, onLinkRef, close };
}
