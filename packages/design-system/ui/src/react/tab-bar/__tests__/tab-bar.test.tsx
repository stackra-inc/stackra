/**
 * Stackra file contract:
 * Purpose: proves the web TabBar is a named navigation landmark of at most five links, the current one marked as the
 *          page, a badge said in the tab's name, and `onPress` run for a tab without an `href`; that it is a floating
 *          pill by default and the earlier full-width bar for `variant="docked"`; that the current floating tab sits
 *          on an `accent-soft` lozenge, no tab is `muted`, the icon is 24 px and the label `--text-3xs`; that no tab
 *          carries the material role or `data-pressed`; and that a fixed bar, and only a fixed bar, is followed by one
 *          hidden block of its own height.
 * Boundary: jsdom with React Aria's Link. jsdom lays nothing out, so sizes, the safe-area offset and the computed
 *           colours are the end-to-end suite's (`apps/playground/e2e/__tests__/tab-bar.e2e.test.ts`); here the classes
 *           that draw them are read.
 * Runtime: browser
 * Governing contract: ADR 0302 (decision 3); ADR 0022 (test placement); STA-1371; STA-3125.
 */
// @vitest-environment jsdom
import { fireEvent, isInaccessible, render, screen } from "@testing-library/react";

import { TabBar } from "#react/tab-bar/tab-bar";

const VARIANTS = ["floating", "docked"] as const;

const ITEMS = [
  { id: "t1", label: "Home", href: "/", isCurrent: true },
  { id: "t2", label: "Orders", href: "/orders", badge: 3 },
  { id: "t3", label: "Alerts", href: "/alerts" },
];

describe("TabBar (web)", () => {
  it("draws five named tabs with the current page and badges", () => {
    const more = vi.fn();
    render(
      <TabBar
        label="Main"
        position="static"
        items={[
          { id: "t1", label: "Home", href: "/", isCurrent: true },
          { id: "t2", label: "Orders", href: "/orders", badge: 3 },
          { id: "t3", label: "Products", href: "/products" },
          { id: "t4", label: "Customers", href: "/customers" },
          { id: "t5", label: "More", onPress: more },
          { id: "t6", label: "Sixth", href: "/sixth" },
        ]}
      />,
    );
    expect(screen.getByRole("navigation", { name: "Main" })).toBeTruthy();
    expect(screen.queryByText("Sixth")).toBeNull();
    expect(screen.getByRole("link", { name: "Home" }).getAttribute("aria-current")).toBe("page");
    expect(screen.getByRole("link", { name: "Orders, 3" }).getAttribute("href")).toBe("/orders");
    fireEvent.click(screen.getByRole("link", { name: "More" }));
    expect(more).toHaveBeenCalledOnce();
  });

  // @covers sta-3125:FR-001 sta-3125:FR-005 sta-3125:AC-001 sta-3125:P-001 sta-3125:P-005
  it("is a floating pill with the tab-bar role and no top rule when no variant is given", () => {
    render(<TabBar label="Main" items={ITEMS} />);
    const bar = screen.getByRole("navigation", { name: "Main" });
    expect(bar.getAttribute("data-variant")).toBe("floating");
    expect(bar.classList.contains("material-role-tab-bar")).toBe(true);
    expect(bar.classList.contains("rounded-[var(--radius-pill)]")).toBe(true);
    expect(bar.classList.contains("border-t")).toBe(false);
    expect(bar.classList.contains("border-separator")).toBe(false);
  });

  // @covers sta-3125:FR-001 sta-3125:AC-002 sta-3125:P-001
  it("keeps the earlier full-width bar with its top rule for variant docked", () => {
    render(<TabBar label="Main" variant="docked" position="fixed" items={ITEMS} />);
    const bar = screen.getByRole("navigation", { name: "Main" });
    expect(bar.getAttribute("data-variant")).toBe("docked");
    for (const name of ["border-t", "border-separator", "fixed", "inset-x-0", "bottom-0"])
      expect(bar.classList.contains(name)).toBe(true);
    expect(bar.classList.contains("material-role-tab-bar")).toBe(true);
    expect(bar.classList.contains("rounded-[var(--radius-pill)]")).toBe(false);
  });

  // @covers sta-3125:FR-002
  it("pins a fixed pill to the viewport and keeps a static one in the flow", () => {
    const { rerender } = render(<TabBar label="Main" items={ITEMS} />);
    const fixed = screen.getByRole("navigation", { name: "Main" });
    expect(fixed.getAttribute("data-position")).toBe("fixed");
    for (const name of ["fixed", "inset-x-5", "mx-auto", "w-fit", "md:hidden"])
      expect(fixed.classList.contains(name)).toBe(true);
    expect(fixed.className).toContain("bottom-[max(calc(var(--spacing)*5),");
    expect(fixed.classList.contains("inset-x-0")).toBe(false);
    rerender(<TabBar label="Main" position="static" items={ITEMS} />);
    const flow = screen.getByRole("navigation", { name: "Main" });
    expect(flow.getAttribute("data-position")).toBe("static");
    expect(flow.classList.contains("fixed")).toBe(false);
    expect(flow.classList.contains("md:hidden")).toBe(false);
  });

  // @covers sta-3125:FR-003 sta-3125:AC-005 sta-3125:P-003
  it("puts only the current floating tab on an accent-soft lozenge, its label semibold", () => {
    render(<TabBar label="Main" position="static" items={ITEMS} />);
    const links = screen.getAllByRole("link");
    for (const link of links) {
      expect(link.firstElementChild?.getAttribute("aria-hidden")).toBe("true");
    }
    const lozenges = links.map((link) => link.firstElementChild);
    const soft = lozenges.filter((lozenge) => lozenge?.classList.contains("bg-accent-soft"));
    expect(soft).toHaveLength(1);
    const home = screen.getByRole("link", { name: "Home" });
    expect(home.getAttribute("aria-current")).toBe("page");
    expect(home.firstElementChild).toBe(soft[0]);
    expect(home.classList.contains("text-accent-soft-foreground")).toBe(true);
    expect(home.lastElementChild?.classList.contains("font-semibold")).toBe(true);
    const orders = screen.getByRole("link", { name: "Orders, 3" });
    expect(orders.classList.contains("text-foreground")).toBe(true);
    expect(orders.lastElementChild?.classList.contains("font-medium")).toBe(true);
  });

  // The computed focus ring, hover fill and forced-colours border are the e2e test's (FR-006).
  it("draws the focus ring, the hover fill and the forced-colours border on the lozenge", () => {
    render(<TabBar label="Main" position="static" items={ITEMS} />);
    const home = screen.getByRole("link", { name: "Home" });
    const orders = screen.getByRole("link", { name: "Orders, 3" });
    for (const link of [home, orders]) {
      const lozenge = link.firstElementChild;
      expect(link.classList.contains("outline-none")).toBe(true);
      expect(lozenge?.classList.contains("group-data-[focus-visible]:outline-focus")).toBe(true);
      expect(lozenge?.classList.contains("duration-(--duration-fast)")).toBe(true);
      expect(lozenge?.classList.contains("motion-reduce:transition-none")).toBe(true);
    }
    const resting = orders.firstElementChild;
    expect(home.firstElementChild?.classList.contains("forced-colors:border")).toBe(true);
    expect(resting?.classList.contains("group-data-[hovered]:bg-default")).toBe(true);
    expect(resting?.classList.contains("group-data-[pressed]:bg-default")).toBe(true);
  });

  // @covers sta-3125:AC-005 sta-3125:NFR-002
  it.each(VARIANTS)("draws no tab and no label muted in %s", (variant) => {
    const { container } = render(
      <TabBar label="Main" variant={variant} position="static" items={ITEMS} />,
    );
    expect(container.innerHTML).not.toContain("text-muted");
  });

  // @covers sta-3125:FR-005 sta-3125:P-005
  it.each(VARIANTS)("asks for the role on the bar alone and draws no blur in %s", (variant) => {
    const { container } = render(
      <TabBar label="Main" variant={variant} position="static" items={ITEMS} />,
    );
    for (const link of screen.getAllByRole("link")) {
      expect(link.classList.contains("material-role-tab-bar")).toBe(false);
      expect(link.hasAttribute("data-pressed")).toBe(false);
    }
    expect(container.querySelectorAll(".material-role-tab-bar")).toHaveLength(1);
    expect(container.innerHTML).not.toContain("backdrop");
  });

  // @covers sta-3125:FR-004 sta-3125:P-004
  it("draws a 24 px icon over a --text-3xs label in each floating tab", () => {
    render(<TabBar label="Main" position="static" items={ITEMS} />);
    for (const link of screen.getAllByRole("link")) {
      const icon = link.children[1];
      const text = link.lastElementChild;
      expect(icon?.classList.contains("size-6")).toBe(true);
      expect(icon?.classList.contains("[&_svg]:size-6")).toBe(true);
      expect(text?.classList.contains("text-(length:--text-3xs)")).toBe(true);
      expect(text?.classList.contains("truncate")).toBe(true);
    }
  });

  // @covers sta-3125:FR-007 sta-3125:AC-006 sta-3125:P-007
  it.each(VARIANTS)("follows a fixed %s bar with one hidden block only", (variant) => {
    const { container, rerender } = render(
      <TabBar label="Main" variant={variant} position="fixed" items={ITEMS} />,
    );
    const bar = screen.getByRole("navigation", { name: "Main" });
    const blocks = [...container.querySelectorAll(":scope > [aria-hidden]")];
    expect(blocks).toHaveLength(1);
    const block = blocks[0] as HTMLElement;
    expect(block.previousElementSibling).toBe(bar);
    expect(block.classList.contains("md:hidden")).toBe(true);
    expect(block.textContent).toBe("");
    expect(isInaccessible(block)).toBe(true);
    expect(screen.getAllByRole("navigation")).toHaveLength(1);
    rerender(<TabBar label="Main" variant={variant} position="static" items={ITEMS} />);
    expect(container.querySelectorAll(":scope > [aria-hidden]")).toHaveLength(0);
  });

  // @covers sta-3125:FR-007
  it("sizes the hidden block to the pill, or to the docked bar", () => {
    const { container, rerender } = render(<TabBar label="Main" items={ITEMS} />);
    const floating = container.querySelector(":scope > [aria-hidden]");
    expect(floating?.className).toContain("h-[calc(var(--spacing)*17.5+max(");
    rerender(<TabBar label="Main" variant="docked" items={ITEMS} />);
    const docked = container.querySelector(":scope > [aria-hidden]");
    expect(docked?.className).toContain("h-[calc(var(--spacing)*14+var(--safe-area-bottom))]");
  });

  // @covers sta-3125:FR-008
  it.each(VARIANTS)("names each tab by its label, then its badge, in %s", (variant) => {
    render(<TabBar label="Main" variant={variant} position="static" items={ITEMS} />);
    expect(screen.getByRole("link", { name: "Orders, 3" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Home" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Alerts" })).toBeTruthy();
  });
});
