/**
 * Stackra file contract:
 * Purpose: proves `BottomSheetLayer` and `sheetPresentation` (STA-3590): with `@gorhom/bottom-sheet` installed the
 *          layer is HeroUI Native's own portal, overlay and content with the props passed through, and a sheet
 *          presentation stays `bottom-sheet`; without it the layer is a transparent React Native `Modal` that shows
 *          while the sheet is open, a scrim hidden from screen readers that closes on press only when allowed, an
 *          Android back button that closes only a dismissable sheet, and a modal dialog panel labelled by the sheet's
 *          title (or `accessibilityLabel`), inset or padded clear of the home bar, as tall as its first snap point;
 *          selects fall back to `dialog`, menus to `popover`; and a `Drawer` (so a `Sheet`) opens as that panel.
 * Boundary: React Native and HeroUI Native do not render in vitest, so they are recording stand-ins that render plain
 *           DOM; what reaches them is checked, not the drawing. Whether the peer is installed is a switch per test.
 * Runtime: node
 * Governing contract: ADR 0302 (decision 3); ADR 0022 (test placement); WCAG 2.2 SC 2.1.2 and 4.1.2; STA-3590.
 */
// @vitest-environment jsdom
import { fireEvent, render } from "@testing-library/react";
import type { BottomSheetOverlayProps } from "heroui-native";
import type { ReactNode } from "react";

import { BottomSheetLayer } from "#native/bottom-sheet-layer/bottom-sheet-layer";
import type { BottomSheetLayerContentProps } from "#native/bottom-sheet-layer/bottom-sheet-layer-content.props";
import type { BottomSheetLayerPortalProps } from "#native/bottom-sheet-layer/bottom-sheet-layer-portal.props";
import { sheetPresentation } from "#native/bottom-sheet-layer/sheet-presentation.function";
import { Drawer } from "#native/drawer/drawer";

const state = vi.hoisted(() => ({
  installed: false,
  isOpen: true,
  reduced: false,
  closed: [] as boolean[],
  props: {} as Record<string, Record<string, unknown>>,
}));

vi.mock("#native/bottom-sheet-layer/is-bottom-sheet-installed.function", () => ({
  isBottomSheetInstalled: () => state.installed,
}));

vi.mock("heroui-native", async () => {
  const { createElement } = await import("react");
  const record = (name: string) => (props: Record<string, unknown>) => {
    state.props[name] = props;
    return createElement("div", { "data-testid": name }, props["children"] as ReactNode);
  };
  return {
    BottomSheet: Object.assign(record("sheet"), {
      Trigger: record("trigger"),
      Portal: record("portal"),
      Overlay: record("overlay"),
      Content: record("content"),
      Title: record("title"),
      Close: record("close"),
    }),
    Dialog: Object.assign(record("dialog"), {
      Trigger: record("dialog-trigger"),
      Portal: record("dialog-portal"),
      Overlay: record("dialog-overlay"),
      Content: record("dialog-content"),
    }),
    useBottomSheet: () => ({
      isOpen: state.isOpen,
      onOpenChange: (open: boolean) => state.closed.push(open),
      nativeID: "sheet-1",
    }),
    useDialog: () => ({ isOpen: true, onOpenChange: () => undefined }),
  };
});

vi.mock("react-native", async () => {
  const { createElement } = await import("react");
  const record = (name: string) => (props: Record<string, unknown>) => {
    state.props[name] = props;
    return createElement("div", { "data-testid": name }, props["children"] as ReactNode);
  };
  return {
    Platform: { OS: "ios" },
    Modal: (props: Record<string, unknown>) => {
      state.props["modal"] = props;
      return props["visible"] === true
        ? createElement("div", { "data-testid": "modal" }, props["children"] as ReactNode)
        : null;
    },
    KeyboardAvoidingView: record("keyboard"),
    Pressable: (props: Record<string, unknown>) => {
      state.props["scrim"] = props;
      return createElement("button", {
        type: "button",
        "data-testid": "scrim",
        onClick: props["onPress"] as () => void,
      });
    },
    View: (props: Record<string, unknown>) => {
      if (props["role"] === "dialog") state.props["panel"] = props;
      return createElement("div", null, props["children"] as ReactNode);
    },
    useWindowDimensions: () => ({ width: 390, height: 800 }),
  };
});

vi.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 20, left: 0, right: 0 }),
}));

vi.mock("react-native-reanimated", () => ({
  useReducedMotion: () => state.reduced,
  SlideInLeft: "SlideInLeft",
  SlideInRight: "SlideInRight",
  SlideOutLeft: "SlideOutLeft",
  SlideOutRight: "SlideOutRight",
}));

vi.mock("#native/view-stack/view-stack", () => ({
  ViewStack: Object.assign(() => null, { View: () => null, Back: () => null }),
}));
vi.mock("#native/modal/back-button-block", () => ({ BackButtonBlock: () => null }));
// The drawer's header parts import these; stand-ins keep their HeroUI and icon imports out of the test.
vi.mock("#native/icon-button/icon-button", () => ({ IconButton: () => null }));
vi.mock("#native/text/text", async () => {
  const { createElement } = await import("react");
  return {
    Text: (props: Record<string, unknown>) =>
      createElement("span", null, props["children"] as ReactNode),
  };
});
vi.mock("#native/slot-icon/slot-icon", () => ({ SlotIcon: () => null }));

const propsOf = (name: string) => state.props[name] ?? {};

/** One sheet layer inside HeroUI's root stand-in, as the Drawer draws it. */
const layer = (
  portal: Omit<BottomSheetLayerPortalProps, "children"> = {},
  overlay: BottomSheetOverlayProps = {},
  content: Omit<BottomSheetLayerContentProps, "children"> = {},
) =>
  render(
    <BottomSheetLayer.Portal {...portal}>
      <BottomSheetLayer.Overlay {...overlay} />
      <BottomSheetLayer.Content {...content}>
        <span>Body</span>
      </BottomSheetLayer.Content>
    </BottomSheetLayer.Portal>,
  );

beforeEach(() => {
  state.installed = false;
  state.isOpen = true;
  state.reduced = false;
  state.closed.length = 0;
  state.props = {};
});

describe("BottomSheetLayer with @gorhom/bottom-sheet", () => {
  it("is HeroUI Native's portal, overlay and content, props passed through", () => {
    state.installed = true;
    layer(
      { unstable_accessibilityContainerViewIsModal: true, isDismissable: false },
      { isCloseOnPress: false, variant: "blur" },
      { detached: true, bottomInset: 32, accessibilityLabel: "Filters" },
    );
    expect(propsOf("portal")).toMatchObject({ unstable_accessibilityContainerViewIsModal: true });
    expect(propsOf("portal")).not.toHaveProperty("isDismissable");
    expect(propsOf("overlay")).toMatchObject({ isCloseOnPress: false, variant: "blur" });
    expect(propsOf("content")).toMatchObject({ detached: true, accessibilityLabel: "Filters" });
    expect(propsOf("modal")).toEqual({});
  });

  it("keeps a sheet presentation", () => {
    state.installed = true;
    expect(sheetPresentation("dialog")).toBe("bottom-sheet");
    expect(sheetPresentation("popover")).toBe("bottom-sheet");
  });
});

describe("BottomSheetLayer without @gorhom/bottom-sheet", () => {
  it("is a transparent Modal that shows while the sheet is open and slides unless Reduce Motion", () => {
    const { getByTestId, getByText, rerender } = layer();
    expect(getByTestId("modal")).toBeTruthy();
    expect(getByText("Body")).toBeTruthy();
    expect(propsOf("modal")).toMatchObject({
      visible: true,
      transparent: true,
      animationType: "slide",
      statusBarTranslucent: true,
    });
    expect(propsOf("keyboard")["behavior"]).toBe("padding");
    expect(propsOf("portal")).toEqual({});
    state.isOpen = false;
    state.reduced = true;
    rerender(
      <BottomSheetLayer.Portal>
        <span>Body</span>
      </BottomSheetLayer.Portal>,
    );
    expect(propsOf("modal")).toMatchObject({ visible: false, animationType: "none" });
  });

  it("closes on the Android back button only when dismissable", () => {
    layer();
    (propsOf("modal")["onRequestClose"] as () => void)();
    expect(state.closed).toEqual([false]);
    state.closed.length = 0;
    layer({ isDismissable: false });
    (propsOf("modal")["onRequestClose"] as () => void)();
    expect(state.closed).toEqual([]);
  });

  it("dims with HeroUI's scrim, hidden from screen readers, and closes on press only when allowed", () => {
    const { getByTestId, unmount } = layer();
    expect(propsOf("scrim")).toMatchObject({
      accessibilityElementsHidden: true,
      importantForAccessibility: "no-hide-descendants",
      className: "bottom-sheet__overlay",
    });
    fireEvent.click(getByTestId("scrim"));
    expect(state.closed).toEqual([false]);
    unmount();
    state.closed.length = 0;
    const again = layer({}, { isCloseOnPress: false, className: "bg-transparent" });
    expect(propsOf("scrim")["className"]).toBe("bottom-sheet__overlay bg-transparent");
    fireEvent.click(again.getByTestId("scrim"));
    expect(state.closed).toEqual([]);
  });

  it("is a modal dialog panel, labelled, inset clear of the home bar when detached", () => {
    layer(
      {},
      {},
      {
        detached: true,
        bottomInset: 32,
        className: "mx-4",
        backgroundClassName: "rounded-[var(--radius-container)]",
        accessibilityLabel: "Filters",
      },
    );
    expect(propsOf("panel")).toMatchObject({
      role: "dialog",
      "aria-modal": true,
      "aria-labelledby": "sheet-1_label",
      accessibilityViewIsModal: true,
      accessibilityLabel: "Filters",
      className:
        "bottom-sheet__content-background overflow-hidden rounded-[var(--radius-container)] mx-4",
      style: { marginBottom: 32, maxHeight: "90%" },
    });
  });

  it("is padded by the safe area when not detached, and as tall as its first snap point", () => {
    layer({}, {}, { snapPoints: ["50%", "90%"] });
    expect(propsOf("panel")["style"]).toEqual({ marginBottom: 0, height: "50%" });
    expect(propsOf("panel")).not.toHaveProperty("accessibilityLabel");
  });

  it("falls back to a dialog for a select and a popover for a menu", () => {
    expect(sheetPresentation("dialog")).toBe("dialog");
    expect(sheetPresentation("popover")).toBe("popover");
  });

  it("opens a Drawer (and so a Sheet) as the Modal panel, named by its label", () => {
    const { getByText } = render(
      <Drawer isOpen label="Filters" isDismissable={false}>
        <span>Choices</span>
      </Drawer>,
    );
    expect(getByText("Choices")).toBeTruthy();
    expect(propsOf("modal")["visible"]).toBe(true);
    expect(propsOf("panel")).toMatchObject({
      accessibilityLabel: "Filters",
      style: { marginBottom: 32, maxHeight: "90%" },
    });
    expect(propsOf("scrim")).toBeDefined();
    (propsOf("modal")["onRequestClose"] as () => void)();
    expect(state.closed).toEqual([]);
    expect(propsOf("content")).toEqual({});
  });
});
