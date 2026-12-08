/**
 * Stackra file contract:
 * Purpose: proves `adaptiveAsidesOf` against the adaptive-asides board: the same screen at 1280, 1440, 1680 and 1920 px
 *          with no drawer, a standard drawer, a wide or full drawer, and a pinned side panel under a standard drawer
 *          (each cell's side panel, right panel and main width); that it names what it folded so the note shows; that
 *          a pin holds against the main area's floor as well as the drawer; that what the person folded stays folded
 *          with no note; that a resized side panel counts at its width; and that an app without a right panel gives it
 *          no room.
 * Boundary: a pure function; no DOM.
 * Runtime: node
 * Governing contract: ADR 0022 (test placement); STA-3811 (the adaptive asides, owner 2026-12-08).
 */
import type { AdaptiveAsides } from "#contracts/types/adaptive-asides.type";
import { adaptiveAsidesOf } from "#core/functions/adaptive-asides-of.function";

/** One cell of the board: the window's width, then the side panel, the right panel and the main area's width. */
type Cell = readonly [number, AdaptiveAsides["sidePanel"], AdaptiveAsides["rightPanel"], number];

/** The three figures of a layout, compared at once. */
const figuresOf = (layout: AdaptiveAsides): readonly unknown[] => [
  layout.sidePanel,
  layout.rightPanel,
  layout.mainWidth,
];

describe("adaptiveAsidesOf", () => {
  it.each<Cell>([
    [1280, "folded", "open", 848],
    [1440, "open", "open", 728],
    [1680, "open", "open", 968],
    [1920, "open", "open", 1208],
  ])(
    "with no drawer at %d px, keeps the main area at 720 or more",
    (windowWidth, side, right, main) => {
      expect(figuresOf(adaptiveAsidesOf({ windowWidth }))).toEqual([side, right, main]);
    },
  );

  it.each<Cell>([
    [1280, "folded", "open", 848],
    [1440, "folded", "open", 1008],
    [1680, "open", "open", 968],
    [1920, "open", "open", 1208],
  ])(
    "with a standard drawer at %d px, folds the side panel under 1680",
    (windowWidth, side, right, main) => {
      expect(figuresOf(adaptiveAsidesOf({ windowWidth, drawer: "standard" }))).toEqual([
        side,
        right,
        main,
      ]);
    },
  );

  it.each<Cell>([
    [1280, "folded", "strip", 1188],
    [1440, "folded", "strip", 1348],
    [1680, "folded", "strip", 1588],
    [1920, "folded", "strip", 1828],
  ])("with a wide drawer at %d px, folds both asides", (windowWidth, side, right, main) => {
    expect(figuresOf(adaptiveAsidesOf({ windowWidth, drawer: "wide" }))).toEqual([
      side,
      right,
      main,
    ]);
    expect(figuresOf(adaptiveAsidesOf({ windowWidth, drawer: "full" }))).toEqual([
      side,
      right,
      main,
    ]);
  });

  it.each<Cell>([
    [1280, "open", "strip", 908],
    [1440, "open", "open", 728],
    [1680, "open", "open", 968],
    [1920, "open", "open", 1208],
  ])(
    "with the side panel pinned under a standard drawer at %d px, never folds it",
    (windowWidth, side, right, main) => {
      const layout = adaptiveAsidesOf({ windowWidth, drawer: "standard", isSidePanelPinned: true });
      expect(figuresOf(layout)).toEqual([side, right, main]);
    },
  );

  it("names what it folded to make room, so the note shows, and nothing when all stays", () => {
    expect(adaptiveAsidesOf({ windowWidth: 1440, drawer: "narrow" }).foldedToMakeRoom).toEqual([
      "side-panel",
    ]);
    const wide = adaptiveAsidesOf({ windowWidth: 1920, drawer: "wide" });
    expect(wide.foldedToMakeRoom).toEqual(["side-panel", "right-panel"]);
    expect(wide.isNoteShown).toBe(true);
    const roomy = adaptiveAsidesOf({ windowWidth: 1920, drawer: "standard" });
    expect(roomy.foldedToMakeRoom).toEqual([]);
    expect(roomy.isNoteShown).toBe(false);
  });

  it("holds both pinned asides, even when the main area falls under 720", () => {
    const layout = adaptiveAsidesOf({
      windowWidth: 1280,
      drawer: "wide",
      isSidePanelPinned: true,
      isRightPanelPinned: true,
    });
    expect(figuresOf(layout)).toEqual(["open", "open", 568]);
    expect(layout.isNoteShown).toBe(false);
  });

  it("keeps what the person folded folded, with no note for it", () => {
    const layout = adaptiveAsidesOf({
      windowWidth: 1280,
      isSidePanelOpen: false,
      isRightPanelOpen: false,
    });
    expect(figuresOf(layout)).toEqual(["folded", "strip", 1188]);
    expect(layout.foldedToMakeRoom).toEqual([]);
  });

  it("counts a resized side panel at its width, and gives an app with no right panel no room for one", () => {
    expect(adaptiveAsidesOf({ windowWidth: 1440, sidePanelWidth: 480 }).sidePanel).toBe("folded");
    const alone = adaptiveAsidesOf({ windowWidth: 1280, hasRightPanel: false });
    expect(figuresOf(alone)).toEqual(["open", "none", 948]);
  });
});
