/**
 * Stackra file contract:
 * Purpose: proves the web layout primitives map their gap to the spacing scale and their alignment to classes, that
 *          Grid takes a fixed column count or fills columns at a minimum width, that Center caps its width, and that
 *          each passes `div` props through; and that Stack, Cluster and Grid let their children shrink below their
 *          content and Cluster wraps by default, with `isSingleLine` and `isContentSized` as the opt-outs (STA-3690).
 * Boundary: jsdom; classes and styles are checked, not looks.
 * Runtime: browser
 * Governing contract: ADR 0302 (decision 3); ADR 0022 (test placement); STA-1371; STA-3690.
 */
// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";

import { Center } from "#react/layout/center";
import { Cluster } from "#react/layout/cluster";
import { Grid } from "#react/layout/grid";
import { Stack } from "#react/layout/stack";

/**
 * The zero-specificity child classes (STA-3690): `:where()` keeps a child's own `min-w-*` or `max-w-*` winning, where
 * Tailwind's `*:` variant would outrank and undo it.
 */
const SHRINK = "[:where(&>*)]:min-w-0";
/** The zero-specificity cap of a Stack block at the column's width. */
const CAP = "[:where(&>*)]:max-w-full";

/** The classes of the element with the test id `id`, one by one. */
const classes = (id: string) => screen.getByTestId(id).className.split(" ");

describe("layout primitives (web)", () => {
  it("stacks with the default gap and a chosen alignment", () => {
    render(
      <Stack data-testid="stack" align="center" aria-label="Blocks">
        <i />
      </Stack>,
    );
    const stack = screen.getByTestId("stack");
    expect(stack.className).toContain("flex-col");
    expect(stack.className).toContain("gap-4");
    expect(stack.className).toContain("items-center");
    expect(stack.getAttribute("aria-label")).toBe("Blocks");
  });

  it("wraps a cluster with its gap and justification", () => {
    render(<Cluster data-testid="cluster" gap="xs" justify="between" />);
    const cluster = screen.getByTestId("cluster");
    expect(cluster.className).toContain("flex-wrap");
    expect(cluster.className).toContain("gap-1");
    expect(cluster.className).toContain("justify-between");
  });

  it("lays a grid in fixed columns, or as many as fit the minimum width", () => {
    const { rerender } = render(<Grid data-testid="grid" columns={3} />);
    expect(screen.getByTestId("grid").style.gridTemplateColumns).toBe("repeat(3, minmax(0, 1fr))");
    rerender(<Grid data-testid="grid" minItemWidth={200} gap="lg" />);
    const grid = screen.getByTestId("grid");
    expect(grid.style.gridTemplateColumns).toContain("auto-fill");
    expect(grid.style.gridTemplateColumns).toContain("200px");
    expect(grid.className).toContain("gap-6");
  });

  it("centres a capped column", () => {
    render(<Center data-testid="center" maxWidth="sm" isTextCentered />);
    const center = screen.getByTestId("center");
    expect(center.className).toContain("mx-auto");
    expect(center.className).toContain("max-w-sm");
    expect(center.className).toContain("text-center");
  });

  // The phone-width defaults (STA-3690): a chat line or a cost footer inside a layout part wraps instead of overflowing.
  it("lets the children of every layout part shrink below their content by default", () => {
    render(
      <>
        <Stack data-testid="stack" />
        <Cluster data-testid="cluster" />
        <Grid data-testid="grid" />
      </>,
    );
    for (const id of ["stack", "cluster", "grid"]) {
      expect(screen.getByTestId(id).className.split(" ")).toContain(SHRINK);
    }
    // A stretched Stack block is already the column's width, so it gets no cap: the cap sits in the utilities layer
    // and would raise a HeroUI component's own narrower `max-width` (a RangeCalendar's) to the full column.
    expect(screen.getByTestId("stack").className.split(" ")).not.toContain(CAP);
    // A Cluster wraps by default.
    expect(screen.getByTestId("cluster").className.split(" ")).toContain("flex-wrap");
  });

  it.each(["start", "center", "end"] as const)(
    "caps a Stack block at the column's width when it sits at the %s, sized to its content",
    (align) => {
      render(<Stack data-testid="stack" align={align} />);
      expect(classes("stack")).toContain(CAP);
      expect(classes("stack")).toContain(SHRINK);
    },
  );

  it("keeps a single line or the content widths only when asked", () => {
    render(
      <>
        <Stack data-testid="stack" align="start" isContentSized />
        <Cluster data-testid="line" isSingleLine />
        <Cluster data-testid="sized" isContentSized />
        <Grid data-testid="grid" isContentSized />
      </>,
    );
    expect(classes("line")).toContain("flex-nowrap");
    expect(classes("line")).not.toContain("flex-wrap");
    // One line, but its items still shrink, so a long one truncates instead of pushing the row out.
    expect(classes("line")).toContain(SHRINK);
    for (const id of ["stack", "sized", "grid"]) {
      expect(classes(id)).not.toContain(SHRINK);
      expect(classes(id)).not.toContain(CAP);
      // The opt-out never reaches the DOM as an attribute.
      expect(screen.getByTestId(id).hasAttribute("isContentSized")).toBe(false);
    }
  });
});
