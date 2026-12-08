/**
 * Stackra file contract:
 * Purpose: `OverlayDrawer`, the one overlay base of the drawers addressed by the URL, built on the package's `Sheet`
 *          (HeroUI's Sheet, not a fork of it). It owns: the form (a side drawer from the inline end from 900 px, a
 *          bottom sheet below, a form on the full screen below 640 px); the width (Narrow 400, Standard 640, Wide 960
 *          or Full, the deprecated `size` drawn at the nearest step) and the resize edge, from 400 to 1280 px with a
 *          40 px snap to the steps, remembered per `kind` with the width menu's choice; the stack (a drawer opened
 *          inside another is a layer over it, the third layer opens as a page, a fourth is refused) and its strips
 *          (each layer under the top is drawn at the top width plus 28 px per depth, dimmed and inert, with a strip on
 *          its exposed edge that names it and goes back to it; the top layer is capped so the strips always show); the
 *          area it stands over (a `DrawerArea`'s, 8 px in from its edges, else the window's); one scrim (the page
 *          colour at 55 % over a 6 px blur, solid when transparency is reduced, on that area alone); the transition
 *          gate (it holds `OVERLAY_GATE` while it moves, and `onExited` runs after the exit); unsaved edits (a dirty
 *          layer asks inside itself before any close drops them); the keys (Escape closes the top layer, an open
 *          picker first, and asks when dirty; ⌘[ closes the top layer; focus goes back to what opened it); and the
 *          preview beside the drawer, with no scrim over it.
 * Boundary: controlled; the open state is the caller's (`RouteDrawer` and `StackedDrawer` own it). The look is
 *           HeroUI's sheet themed by `@stackra/tokens`; the scrim's blur strength is HeroUI's blur backdrop with its
 *           `--blur-sm` set to 6 px. React Aria traps focus, hides the page behind (and the layers under the top one,
 *           all but their strips) and closes only the top sheet on Escape and a press outside; a covered sheet keeps
 *           its place for its strip instead of HeroUI's scale-back. Drawers stay at HeroUI's overlay level, above a
 *           bottom dock. Widths, strips and the area apply to side drawers; a bottom sheet keeps HeroUI's nested
 *           sheets. The content reads the layer with `useDrawerLayer()` and stacks layers with `useDrawerStack()`.
 * Runtime: browser
 * Governing contract: ADR 0302 (decision 3); ADR 0312 (overlays); ADR 0317 (2026-10-28 amendment, stacked overlays);
 *          ADR 0508 (shortcuts); ADR 0060 (right-to-left); STA-3051; STA-3811 (one width scale, the strips of the
 *          layers below, the drawer area); WCAG 2.2 SC 2.1.2, 2.4.3, 3.3.4 and 4.1.2.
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
import { UNSAFE_PortalProvider } from "react-aria";
import { useLocale } from "react-aria-components";

import { DRAWER_MAX_DEPTH } from "#core/constants/drawer-max-depth.constant";
import { DRAWER_STRIP_WIDTH } from "#core/constants/drawer-strip-width.constant";
import { DRAWER_WIDTHS } from "#core/constants/drawer-widths.constant";
import { OVERLAY_GATE } from "#core/constants/overlay-gate.constant";
import { ROUTE_DRAWER_PARAMS } from "#core/constants/route-drawer-params.constant";
import { ROUTE_DRAWER_SIZE_ALIASES } from "#core/constants/route-drawer-size-aliases.constant";
import { UI_KEYS } from "#core/constants/ui-keys.constant";
import { canOpenDrawerLayer } from "#core/functions/can-open-drawer-layer.function";
import { drawerEscapeActionOf } from "#core/functions/drawer-escape-action-of.function";
import { drawerLayerSize } from "#core/functions/drawer-layer-size.function";
import { drawerLayersValue } from "#core/functions/drawer-layers-value.function";
import { drawerWidthOf } from "#core/functions/drawer-width-of.function";
import { drawerWidthStepOf } from "#core/functions/drawer-width-step-of.function";
import { parseDrawerLayers } from "#core/functions/parse-drawer-layers.function";
import { stackedDrawerWidth } from "#core/functions/stacked-drawer-width.function";
import { useUiText } from "#react/hooks/use-ui-text";
import { DrawerAreaContext } from "#react/route-drawer/drawer-area-context";
import { DrawerCoverContext } from "#react/route-drawer/drawer-cover-context";
import type { DrawerCover } from "#react/route-drawer/drawer-cover.type";
import { DrawerDiscardPrompt } from "#react/route-drawer/drawer-discard-prompt";
import { DrawerLayerStrip } from "#react/route-drawer/drawer-layer-strip";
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

/**
 * A side drawer's overlay stops at the drawer area's edges (a `DrawerArea`'s custom properties, none outside one), so
 * the scrim covers the area alone and the rail and side panels around it take a pointer.
 */
const AREA_CLIP =
  "[clip-path:inset(var(--drawer-area-top,0)_var(--drawer-area-right,0)_var(--drawer-area-bottom,0)_var(--drawer-area-left,0))]";

/** The room a side drawer has across: the window, less the drawer area's sides and the 8 px insets. */
const ROOM = "100vw - var(--drawer-area-left, 0px) - var(--drawer-area-right, 0px) - 1rem";

/**
 * A layer under the top one: dimmed, and held where it is with its strip showing rather than HeroUI's scale-back of a
 * covered sheet (an inline scroll-driven animation, which only an important rule outranks).
 */
const COVERED = "brightness-[.9] [animation-name:none]!";

/** A picker whose list is open: Escape there closes the list, not the drawer. */
const OPEN_PICKER =
  '[role="combobox"][aria-expanded="true"], [aria-haspopup][aria-expanded="true"]';

/** A side drawer's frame: 8 px in from the drawer area's (or the window's) top, bottom and inline end, as tall as it. */
const areaFrameOf = (isRtl: boolean): CSSProperties => ({
  marginBlock:
    "calc(var(--drawer-area-top, 0px) + 0.5rem) calc(var(--drawer-area-bottom, 0px) + 0.5rem)",
  marginInlineEnd: `calc(var(--drawer-area-${isRtl ? "left" : "right"}, 0px) + 0.5rem)`,
  height: "calc(100% - var(--drawer-area-top, 0px) - var(--drawer-area-bottom, 0px) - 1rem)",
});

/** The classes that apply, or none. */
const classesOf = (classes: readonly (string | false)[]): string | undefined =>
  classes.filter(Boolean).join(" ") || undefined;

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
 * another stacks over it, and the one under shows a strip that goes back to it.
 */
export function OverlayDrawer({
  isOpen,
  onOpenChange,
  onExited,
  width: askedWidth,
  size: askedSize,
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
  const report = use(DrawerCoverContext);
  const area = use(DrawerAreaContext);
  const url = use(DrawerUrlContext);
  const isRtl = useLocale().direction === "rtl";
  const layout = useDrawerLayout();
  const depth = (parent?.depth ?? 0) + 1;
  const isAllowed = canOpenDrawerLayer(depth);
  const opensAt = drawerLayerSize(
    depth,
    drawerWidthOf(askedWidth, askedSize, ROUTE_DRAWER_SIZE_ALIASES),
  );
  const width = useDrawerWidth(kind, opensAt);
  // The third layer opens as a page: no remembered width moves it.
  const own = depth >= DRAWER_MAX_DEPTH ? null : width.width;
  const isFull = own === null;
  const isSide = layout === "wide" || layout === "side";
  const showsPreview = preview !== undefined && preview !== null && layout === "wide" && !isFull;
  const hasScrim = depth === 1 && !showsPreview;
  // What the layers opened over this one report: the top layer's depth and width, and the way back here.
  const [cover, setCover] = useState<DrawerCover | null>(null);
  const isCovered = isSide && cover !== null;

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

  // Back to the drawer under this one: this layer closes; a layer over it that holds edits asks first, and clean layers
  // over it close before this one asks, so its question is in view.
  const back = useCallback(() => {
    if (cover?.hasDirty) {
      cover.back();
      return;
    }
    if (cover !== null && isDirty) cover.back();
    requestClose();
  }, [cover, isDirty, requestClose]);

  // While open as a side drawer, this layer tells the one under it what covers it.
  useEffect(() => {
    if (report === null || !isOpen || !isSide) return undefined;
    report({
      depth: cover?.depth ?? depth,
      width: cover === null ? own : cover.width,
      hasDirty: isDirty || (cover?.hasDirty ?? false),
      back,
    });
    return () => report(null);
  }, [report, isOpen, isSide, cover, depth, own, isDirty, back]);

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

  const step = drawerWidthStepOf(own);
  const canSetWidth = isSide && depth < DRAWER_MAX_DEPTH;
  const { commit } = width;
  const layer = useMemo<RouteDrawerLayer>(
    () => ({
      depth,
      size: opensAt,
      width: step,
      canSetWidth,
      setWidth: (next) => commit(next === "full" ? "full" : DRAWER_WIDTHS[next]),
      layout,
      isDirty,
      isPrompting,
      setDirty: setIsDirty,
      requestClose,
      forceClose,
    }),
    [
      depth,
      opensAt,
      step,
      canSetWidth,
      commit,
      layout,
      isDirty,
      isPrompting,
      requestClose,
      forceClose,
    ],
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

  // A side drawer is as wide as its width, or, under other layers, as the top layer plus a strip per layer between;
  // never wider than the room the area leaves less a strip for each layer under it, which a full drawer or one with a
  // preview fills. A sheet spans the window, and a form fills it (all of it on a phone).
  const shown = cover === null ? own : stackedDrawerWidth(cover.width, depth, cover.depth);
  const room = `calc(${ROOM} - ${DRAWER_STRIP_WIDTH * (depth - 1)}px)`;
  const contentStyle: CSSProperties = isSide
    ? {
        ...areaFrameOf(isRtl),
        width: shown === null || showsPreview ? room : `min(${shown}px, ${room})`,
      }
    : isForm
      ? {
          maxWidth: "none",
          height: layout === "phone" ? "100dvh" : "calc(100dvh - 2rem)",
          maxHeight: "100dvh",
        }
      : { maxWidth: "none" };

  const sheet = (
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
      // A layer over another lets a press through its clear overlay, so the strips under it take it.
      backdropClassName={classesOf([
        hasScrim && SCRIM,
        isSide && AREA_CLIP,
        depth > 1 && "pointer-events-none",
      ])}
      contentClassName={classesOf([depth > 1 && "pointer-events-auto", isCovered && COVERED])}
      contentStyle={contentStyle}
      // A read-only sheet rests part way and can be pulled to full height; a form always opens at full height.
      {...(!isSide && !isForm ? { snapPoints: ["60%"] as const } : {})}
      label={label}
      className={showsPreview ? "h-full flex-row" : "h-full"}
      data-depth={depth}
      data-width={opensAt}
      data-layout={layout}
      {...(isCovered ? { "data-covered": "true" } : {})}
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
        style={showsPreview && own !== null ? { width: `${own}px` } : undefined}
        data-slot="route-drawer-panel"
        onKeyDown={onKeyDown}
      >
        {isSide && cover !== null ? <DrawerLayerStrip onPress={cover.back} /> : null}
        {isSide && own !== null && cover === null ? (
          <DrawerResizeHandle
            width={own}
            fallback={width.fallback}
            edge={isRtl ? "left" : "right"}
            onFollow={width.follow}
            onCommit={commit}
          />
        ) : null}
        <div className="flex min-h-0 flex-1 flex-col" inert={isPrompting || isCovered}>
          <CloseLayerKey onClose={requestClose} />
          <RouteDrawerLayerContext value={layer}>
            <DrawerCoverContext value={setCover}>
              <DrawerStackHost depth={depth}>{children}</DrawerStackHost>
            </DrawerCoverContext>
          </RouteDrawerLayerContext>
        </div>
        {isPrompting ? (
          <DrawerDiscardPrompt onKeep={() => setIsPrompting(false)} onDiscard={forceClose} />
        ) : null}
      </div>
    </Sheet>
  );
  // Inside a drawer area the overlay goes to the area's layer, which carries the area's edges.
  return area === null ? (
    sheet
  ) : (
    <UNSAFE_PortalProvider getContainer={() => area.layer}>{sheet}</UNSAFE_PortalProvider>
  );
}
