/**
 * Stackra file contract:
 * Purpose: `OverlayDrawer`, the one overlay base of the drawers addressed by the URL, built on the package's `Sheet`
 *          (HeroUI's Sheet, not a fork of it). It owns: the form (a side drawer from the inline end from 900 px, a
 *          bottom sheet below, a form on the full screen below 640 px); the size (560, 760, 1040 or full) and the
 *          resize edge, from 480 to 1280 px with a 40 px snap, remembered per `kind`; the stack (a drawer opened
 *          inside another is a layer over it, the third layer opens as a page, a fourth is refused); one scrim (the
 *          page colour at 55 % over a 6 px blur, solid when transparency is reduced); the transition gate (it holds
 *          `OVERLAY_GATE` while it moves, and `onExited` runs after the exit); unsaved edits (a dirty layer asks
 *          inside itself before any close drops them); the keys (Escape closes the top layer, an open picker first,
 *          and asks when dirty; ⌘[ closes the top layer; focus goes back to what opened it); and the preview beside
 *          the drawer, with no scrim over it.
 * Boundary: controlled; the open state is the caller's (`RouteDrawer` and `StackedDrawer` own it). The look is
 *           HeroUI's sheet themed by `@stackra/tokens`; the scrim's blur strength is HeroUI's blur backdrop with its
 *           `--blur-sm` set to 6 px. React Aria traps focus, hides the page behind and closes only the top sheet on
 *           Escape and a press outside. The content reads the layer with `useDrawerLayer()` and stacks layers with
 *           `useDrawerStack()`.
 * Runtime: browser
 * Governing contract: ADR 0302 (decision 3); ADR 0312 (overlays); ADR 0317 (2026-10-28 amendment, stacked overlays);
 *          ADR 0508 (shortcuts); ADR 0060 (right-to-left); STA-3051; WCAG 2.2 SC 2.1.2, 2.4.3, 3.3.4 and 4.1.2.
 */
import { useShortcutActions } from "@stackra/shortcuts/react";
import {
  use,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type ReactElement,
} from "react";
import { useLocale } from "react-aria-components";

import { DRAWER_MAX_DEPTH } from "#core/constants/drawer-max-depth.constant";
import { OVERLAY_GATE } from "#core/constants/overlay-gate.constant";
import { ROUTE_DRAWER_PARAMS } from "#core/constants/route-drawer-params.constant";
import { UI_KEYS } from "#core/constants/ui-keys.constant";
import { canOpenDrawerLayer } from "#core/functions/can-open-drawer-layer.function";
import { drawerEscapeActionOf } from "#core/functions/drawer-escape-action-of.function";
import { drawerLayerSize } from "#core/functions/drawer-layer-size.function";
import { drawerLayersValue } from "#core/functions/drawer-layers-value.function";
import { parseDrawerLayers } from "#core/functions/parse-drawer-layers.function";
import { useUiText } from "#react/hooks/use-ui-text";
import { DrawerDiscardPrompt } from "#react/route-drawer/drawer-discard-prompt";
import { DrawerResizeHandle } from "#react/route-drawer/drawer-resize-handle";
import { DrawerStackHost } from "#react/route-drawer/drawer-stack-host";
import { DrawerUrlContext } from "#react/route-drawer/drawer-url-context";
import type { OverlayDrawerProps } from "#react/route-drawer/overlay-drawer.props";
import { RouteDrawerLayerContext } from "#react/route-drawer/route-drawer-layer-context";
import type { RouteDrawerLayer } from "#react/route-drawer/route-drawer-layer.type";
import { useDrawerLayout } from "#react/route-drawer/use-drawer-layout";
import { useDrawerWidth } from "#react/route-drawer/use-drawer-width";
import { Sheet } from "#react/sheet/sheet";

/**
 * The one scrim, on the bottom layer only: the page colour at 55 % over HeroUI's blur backdrop, whose strength is set
 * to 6 px through its own variable; solid under reduced transparency (the system's or the app's setting). It fades
 * with the overlay's own timing.
 */
const SCRIM = [
  "[--blur-sm:6px] bg-background/55",
  "transition-colors duration-(--duration-overlay-in) ease-(--ease-overlay-in) motion-reduce:transition-none",
  "starting:bg-transparent data-[closed]:bg-transparent",
  "[@media(prefers-reduced-transparency:reduce)]:bg-background in-data-[transparency=reduce]:bg-background",
].join(" ");

/** A picker whose list is open: Escape there closes the list, not the drawer. */
const OPEN_PICKER =
  '[role="combobox"][aria-expanded="true"], [aria-haspopup][aria-expanded="true"]';

/** Registers ⌘[ (Ctrl+[ elsewhere) in the sheet's shortcut scope, so only the top layer hears it. */
function CloseLayerKey({ onClose }: { readonly onClose: () => void }): null {
  const t = useUiText();
  useShortcutActions([
    {
      id: "overlay.back",
      label: t(UI_KEYS.ui.route_drawer.close_layer),
      shortcut: "mod+[",
      run: onClose,
    },
  ]);
  return null;
}

/**
 * A drawer over the page: a side panel from the inline end on a wide window, a bottom sheet on a narrow one. Open it
 * with `isOpen`, hear closes through `onOpenChange`, and unmount or navigate in `onExited`. A drawer opened inside
 * another stacks over it.
 */
export function OverlayDrawer({
  isOpen,
  onOpenChange,
  onExited,
  size: askedSize = "narrow",
  kind,
  label,
  isForm = false,
  preview,
  previewLabel,
  children,
}: OverlayDrawerProps): ReactElement | null {
  const id = useId();
  const t = useUiText();
  const parent = use(RouteDrawerLayerContext);
  const url = use(DrawerUrlContext);
  const isRtl = useLocale().direction === "rtl";
  const layout = useDrawerLayout();
  const depth = (parent?.depth ?? 0) + 1;
  const isAllowed = canOpenDrawerLayer(depth);
  const size = drawerLayerSize(depth, askedSize);
  const isFull = size === "full";
  const isSide = layout === "wide" || layout === "side";
  const width = useDrawerWidth(kind, size === "full" ? "narrow" : size);
  const showsPreview = preview !== undefined && preview !== null && layout === "wide" && !isFull;
  const hasScrim = depth === 1 && !showsPreview;

  // The latest callbacks and address, read when an animation ends rather than when it starts.
  const latest = useRef({ onOpenChange, onExited, url });
  useEffect(() => {
    latest.current = { onOpenChange, onExited, url };
  });

  const [isDirty, setIsDirty] = useState(false);
  const [isPrompting, setIsPrompting] = useState(false);
  // A drawer that opens or closes starts clean with no question showing (adjusted while rendering, not in an effect).
  const [shownOpen, setShownOpen] = useState(isOpen);
  if (shownOpen !== isOpen) {
    setShownOpen(isOpen);
    setIsDirty(false);
    setIsPrompting(false);
  }

  const forceClose = useCallback(() => {
    setIsDirty(false);
    setIsPrompting(false);
    latest.current.onOpenChange(false);
  }, []);

  const requestClose = useCallback(() => {
    if (!isDirty) {
      latest.current.onOpenChange(false);
      return;
    }
    // A question opened while an overlay still moves would not open: wait for the gate.
    void OVERLAY_GATE.whenIdle().then(() => setIsPrompting(true));
  }, [isDirty]);

  // The element that had focus as the drawer opened gets it back after the exit, unless something outside the drawer
  // took it meanwhile.
  const opener = useRef<HTMLElement | null>(null);
  const panel = useRef<HTMLDivElement>(null);
  const finishExit = useCallback(() => {
    const { onExited: exited, url: address } = latest.current;
    // The layers this drawer hosted close with it, so the address stops naming them.
    const layers = parseDrawerLayers(address?.get(ROUTE_DRAWER_PARAMS.layer) ?? null);
    if (layers.length > depth - 1)
      address?.replace({
        [ROUTE_DRAWER_PARAMS.layer]: drawerLayersValue(layers.slice(0, depth - 1)),
      });
    exited?.();
    const element = opener.current;
    const closed = panel.current;
    opener.current = null;
    requestAnimationFrame(() => {
      const active = document.activeElement;
      const isLost =
        active === null ||
        active === document.body ||
        !active.isConnected ||
        (closed !== null && closed.contains(active));
      if (element?.isConnected && isLost) element.focus();
    });
  }, [depth]);

  // Each open and close holds the transition gate until its animation ends; a close then finishes the exit.
  const wasOpen = useRef(false);
  useEffect(() => {
    if (isOpen === wasOpen.current) return;
    wasOpen.current = isOpen;
    if (isOpen) {
      if (document.activeElement instanceof HTMLElement) opener.current = document.activeElement;
      OVERLAY_GATE.hold(id);
    } else {
      OVERLAY_GATE.hold(id, finishExit);
    }
  }, [isOpen, id, finishExit]);
  // Gone mid-animation (a route left by Back): the gate lets go without finishing an exit nobody waits for.
  useEffect(() => () => OVERLAY_GATE.drop(id), [id]);

  useEffect(() => {
    if (isAllowed) return;
    // oxlint-disable-next-line no-console -- reason: a developer error in every build; @stackra/ui has no logger dependency
    console.error(
      `OverlayDrawer: a drawer stack holds at most ${DRAWER_MAX_DEPTH} layers; the layer at depth ${depth} is refused.`,
    );
  }, [isAllowed, depth]);

  const layer = useMemo<RouteDrawerLayer>(
    () => ({
      depth,
      size,
      layout,
      isDirty,
      isPrompting,
      setDirty: setIsDirty,
      requestClose,
      forceClose,
    }),
    [depth, size, layout, isDirty, isPrompting, requestClose, forceClose],
  );

  if (!isAllowed) return null;

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    if (event.key !== "Escape" || event.defaultPrevented) return;
    const target = event.target instanceof Element ? event.target : null;
    const action = drawerEscapeActionOf({
      isTopLayer: target !== null && event.currentTarget.contains(target),
      isPickerOpen: target !== null && target.closest(OPEN_PICKER) !== null,
      isPromptOpen: isPrompting,
      isDirty,
    });
    if (action !== "prompt" && action !== "ask") return;
    event.preventDefault();
    event.stopPropagation();
    if (action === "prompt") setIsPrompting(false);
    else requestClose();
  };

  // A side drawer is as wide as its size (or the remembered width), a full one or one with a preview takes the screen
  // less the insets; a sheet spans the window, and a form fills it (all of it on a phone).
  const contentStyle: CSSProperties = isSide
    ? {
        width:
          isFull || showsPreview
            ? "calc(100vw - 1rem)"
            : `min(${width.width}px, calc(100vw - 1rem))`,
      }
    : isForm
      ? {
          maxWidth: "none",
          height: layout === "phone" ? "100dvh" : "calc(100dvh - 2rem)",
          maxHeight: "100dvh",
        }
      : { maxWidth: "none" };

  return (
    <Sheet
      isOpen={isOpen}
      onOpenChange={(next) => {
        if (!next) latest.current.onOpenChange(false);
      }}
      onAnimationEnd={() => OVERLAY_GATE.release(id)}
      isDismissable={!isDirty && !isPrompting}
      placement={isSide ? "end" : "bottom"}
      isDetached={isSide}
      backdrop={hasScrim ? "blur" : "transparent"}
      backdropClassName={hasScrim ? SCRIM : undefined}
      contentStyle={contentStyle}
      // A read-only sheet rests part way and can be pulled to full height; a form always opens at full height.
      {...(!isSide && !isForm ? { snapPoints: ["60%"] as const } : {})}
      label={label}
      className={showsPreview ? "h-full flex-row" : "h-full"}
      data-depth={depth}
      data-size={size}
      data-layout={layout}
    >
      {showsPreview ? (
        <aside
          aria-label={previewLabel ?? t(UI_KEYS.ui.route_drawer.preview)}
          className="flex min-w-0 flex-1 flex-col overflow-y-auto border-e border-separator bg-background"
          data-slot="route-drawer-preview"
        >
          {preview}
        </aside>
      ) : null}
      <div
        ref={panel}
        role="presentation"
        className={`relative flex min-h-0 min-w-0 flex-col ${showsPreview ? "shrink-0" : "flex-1"}`}
        style={showsPreview ? { width: `${width.width}px` } : undefined}
        data-slot="route-drawer-panel"
        onKeyDown={onKeyDown}
      >
        {isSide && !isFull ? (
          <DrawerResizeHandle
            width={width.width}
            fallback={width.fallback}
            edge={isRtl ? "left" : "right"}
            onFollow={width.follow}
            onCommit={width.commit}
          />
        ) : null}
        <div className="flex min-h-0 flex-1 flex-col" inert={isPrompting}>
          <CloseLayerKey onClose={requestClose} />
          <RouteDrawerLayerContext value={layer}>
            <DrawerStackHost depth={depth}>{children}</DrawerStackHost>
          </RouteDrawerLayerContext>
        </div>
        {isPrompting ? (
          <DrawerDiscardPrompt onKeep={() => setIsPrompting(false)} onDiscard={forceClose} />
        ) : null}
      </div>
    </Sheet>
  );
}
