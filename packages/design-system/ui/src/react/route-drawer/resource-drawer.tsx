/**
 * Stackra file contract:
 * Purpose: `ResourceDrawer`, the layout every drawer addressed by the URL shares: a 56 px head with Back (on a stacked
 *          layer or a stepped drawer), the 16 px title (which names the drawer), a subtitle, chips, header actions (a
 *          `RecordPager` goes first there), the width menu (Narrow, Standard, Wide, Full; also the W key) and Close; a
 *          notice band under the head for one notice, read out politely as it appears; a toolbar pinned under it
 *          (steps, tabs, a filter); one scrolling body; and a 56 px foot with Cancel, the secondary actions and one
 *          primary action, which ⌘↵ (Ctrl+↵ elsewhere) also presses.
 * Boundary: the parts are the package's `Sheet` parts, so it renders inside an `OverlayDrawer`, `RouteDrawer` or
 *           `StackedDrawer`. Close, Cancel and Back go through the layer's `requestClose`, so a drawer with unsaved
 *           edits asks inside itself first. While that question shows, ⌘↵ belongs to it, not to the primary. A primary
 *           with `form` submits that form through its own submit and validation. The width menu shows only while the
 *           layer's width can change (a side drawer below the third layer). The notice band is a polite live region
 *           that stays mounted, so a notice that appears later is announced; put one `Alert` in it.
 * Runtime: browser
 * Governing contract: ADR 0302 (decision 3); ADR 0508 (Mod+Enter confirms); STA-3051 (the ResourceDrawer layout);
 *          STA-3811 (head and foot 56, title 16, the width menu, the notice slot); WCAG 2.2 SC 2.4.6, 4.1.2 and 4.1.3.
 */
import { use, type ReactElement } from "react";

import { UI_KEYS } from "#core/constants/ui-keys.constant";
import { Button } from "#react/button/button";
import { CloseButton } from "#react/close-button/close-button";
import { useUiText } from "#react/hooks/use-ui-text";
import { IconButton } from "#react/icon-button/icon-button";
import { DrawerWidthMenu } from "#react/route-drawer/drawer-width-menu";
import type { ResourceDrawerAction } from "#react/route-drawer/resource-drawer-action.type";
import type { ResourceDrawerProps } from "#react/route-drawer/resource-drawer.props";
import { RouteDrawerLayerContext } from "#react/route-drawer/route-drawer-layer-context";
import { Sheet } from "#react/sheet/sheet";
import { Text } from "#react/text/text";

/** The layout's words. */
const K = UI_KEYS.ui.route_drawer;

/** Submits the form `id` through its own submit event and validation. */
const submitForm = (id: string): void => {
  const form = document.getElementById(id);
  if (form instanceof HTMLFormElement) form.requestSubmit();
};

/** What a press of `action` runs: its handler, or the submit of its form. */
const runOf = (action: ResourceDrawerAction): (() => void) | undefined => {
  if (action.onPress !== undefined) return action.onPress;
  const formId = action.form;
  return formId === undefined ? undefined : () => submitForm(formId);
};

/**
 * The header, toolbar, body and footer of a drawer.
 *
 * @example
 * <RouteDrawer kind="invoice" onClose={leave}>
 *   <ResourceDrawer title="Invoice INV-1042" chips={<Chip>Draft</Chip>} primary={{ label: "Save", onPress: save }}>
 *     <InvoiceForm />
 *   </ResourceDrawer>
 * </RouteDrawer>
 */
export function ResourceDrawer({
  title,
  subtitle,
  chips,
  headerActions,
  notice,
  toolbar,
  children,
  primary,
  secondary,
  footerStart,
  hideCancel = false,
  cancelLabel,
  onBack,
  backLabel,
  closeLabel,
}: ResourceDrawerProps): ReactElement {
  const t = useUiText();
  const layer = use(RouteDrawerLayerContext);
  const close = layer?.requestClose;
  const hasBack = onBack !== undefined || (layer?.depth ?? 1) > 1;
  const hasCancel = !hideCancel && close !== undefined;
  const hasFooter =
    primary !== undefined || (secondary?.length ?? 0) > 0 || footerStart !== undefined || hasCancel;
  const primaryRun = primary === undefined ? undefined : runOf(primary);
  return (
    <>
      <Sheet.Header className="min-h-14 flex-row items-center gap-1 border-b border-separator py-2 ps-3 pe-2">
        {hasBack ? (
          <IconButton
            variant="ghost"
            size="sm"
            icon="chevron-left"
            label={backLabel ?? t(K.back)}
            onPress={() => (onBack === undefined ? close?.() : onBack())}
          />
        ) : null}
        <div className="grid min-w-0 flex-1 gap-0.5 ps-1">
          <Sheet.Title className="truncate text-base">{title}</Sheet.Title>
          {subtitle === undefined ? null : (
            <Text type="small" tone="muted">
              {subtitle}
            </Text>
          )}
          {chips === undefined ? null : (
            <div className="flex flex-wrap items-center gap-1.5">{chips}</div>
          )}
        </div>
        {headerActions === undefined ? null : (
          <div className="flex shrink-0 items-center gap-1.5">{headerActions}</div>
        )}
        {layer?.canSetWidth ? (
          <DrawerWidthMenu width={layer.width} onChange={layer.setWidth} />
        ) : null}
        {close === undefined ? null : (
          <CloseButton label={closeLabel ?? t(K.close)} onPress={close} />
        )}
      </Sheet.Header>
      {/* Always mounted, so a notice that appears later is read out; empty, it takes no room. */}
      <div
        aria-live="polite"
        className={notice == null ? undefined : "shrink-0 px-3.5 pt-2.5"}
        data-slot="resource-drawer-notice"
      >
        {notice}
      </div>
      {toolbar === undefined ? null : (
        <div
          className="shrink-0 border-b border-separator px-5 py-3"
          data-slot="resource-drawer-toolbar"
        >
          {toolbar}
        </div>
      )}
      <Sheet.Body className="py-4">{children}</Sheet.Body>
      {hasFooter ? (
        <Sheet.Footer className="min-h-14 border-t border-separator px-3 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
          {footerStart === undefined ? null : (
            <div className="me-auto flex items-center gap-2">{footerStart}</div>
          )}
          {hasCancel ? (
            <Button variant="tertiary" onPress={close}>
              {cancelLabel ?? t(K.cancel)}
            </Button>
          ) : null}
          {(secondary ?? []).map((action) => (
            <Button
              key={action.label}
              variant={action.variant ?? "secondary"}
              onPress={runOf(action)}
              isLoading={action.isLoading}
              isDisabled={action.isDisabled}
              {...(action.icon === undefined ? {} : { startIcon: action.icon })}
            >
              {action.label}
            </Button>
          ))}
          {primary === undefined ? null : (
            <Button
              variant="primary"
              onPress={primaryRun}
              isLoading={primary.isLoading}
              isDisabled={primary.isDisabled}
              {...(primary.icon === undefined ? {} : { startIcon: primary.icon })}
              shortcut={layer?.isPrompting ? undefined : "mod+enter"}
              shortcutId="overlay.confirm"
            >
              {primary.label}
            </Button>
          )}
        </Sheet.Footer>
      ) : null}
    </>
  );
}
