/**
 * Stackra file contract:
 * Purpose: proves the web DataTable's column tools on the collection engine: a header menu per column whose items move,
 *          pin, hide, group and sort the column; a pinned column sticks at its offset; the keyboard resize ("Resize
 *          column", then the arrows and Enter) reports the new width; and the engine's hidden columns, sort and density
 *          are what the table draws; and puts each column's value kind on its cells as `data-type` (`text` when the column
 *          sets none) for a theme to select, leaves the two tool columns unmarked, and hands the app's `renderCell`
 *          the column it was given, with no `type` added (STA-3193).
 * Boundary: the DataTable over a real `useCollection`; widths are read from the engine.
 * Runtime: node
 * Governing contract: data-collection plan (owner, 2026-10-29); ADR 0505; ADR 0022 (test placement); STA-1371.
 */
// @vitest-environment jsdom
// Traces to STA-3193 (ADR 0537, the neutral hooks).
import { defineIconRegistry } from "@stackra/icons";
import { IconRegistryProvider } from "@stackra/icons/react";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { ChevronLeft, ChevronRight, Ellipsis } from "lucide-react";

import type { CollectionColumn } from "#contracts/types/collection-column.type";
import { DataTable } from "#react/data-table/data-table";
import { useCollection } from "#react/hooks/use-collection";

const COLUMNS: readonly CollectionColumn[] = [
  { id: "order", label: "Order", isSortable: true },
  { id: "city", label: "City", isGroupable: true, isSortable: true },
  { id: "total", label: "Total", type: "number", isSortable: true, width: 120 },
];
const ROWS = [
  { id: "1", order: "#1001", city: "Riyadh", total: 40 },
  { id: "2", order: "#1002", city: "Jeddah", total: 10 },
  { id: "3", order: "#1003", city: "Riyadh", total: 25 },
];

/** The icons the row menu and the disclosure button draw from the app's registry. */
const icons = defineIconRegistry({
  ellipsis: Ellipsis,
  "chevron-left": ChevronLeft,
  "chevron-right": ChevronRight,
});

/** A DataTable on an engine, with a readout of the engine's state. */
function Harness() {
  const collection = useCollection({ columns: COLUMNS, items: ROWS });
  return (
    <>
      <DataTable label="Orders" collection={collection} hasColumnTools />
      <output data-testid="state">
        {JSON.stringify({
          order: collection.columns.map(
            (column) =>
              `${column.id}${column.pin ? `:${column.pin}` : ""}${column.isHidden ? ":hidden" : ""}`,
          ),
          sort: collection.state.sort,
          groupBy: collection.state.groupBy,
          width: collection.columns.find((column) => column.id === "total")?.width,
        })}
      </output>
    </>
  );
}

const state = () =>
  JSON.parse(screen.getByTestId("state").textContent ?? "{}") as Record<string, unknown>;

/** Chooses an item of a column's menu. */
function choose(column: string, item: string) {
  fireEvent.click(screen.getByRole("button", { name: `${column} options` }));
  fireEvent.click(screen.getByRole("menuitem", { name: item }));
}

function Arranged() {
  const collection = useCollection({
    columns: COLUMNS,
    items: ROWS,
    initialState: {
      columns: [{ id: "order" }, { id: "city", isHidden: true }, { id: "total" }],
      sort: [{ column: "total", direction: "ascending" }],
      density: "compact",
    },
  });
  return <DataTable label="Orders" collection={collection} />;
}

const TYPED: readonly CollectionColumn[] = [
  { id: "ref", label: "Reference" },
  { id: "note", label: "Note", type: "text", wrap: true },
  { id: "amount", label: "Amount", type: "number", align: "end" },
  { id: "state", label: "State", type: "choice" },
  { id: "due", label: "Due", type: "date" },
  { id: "paid", label: "Paid", type: "boolean" },
];
const TYPED_ROWS = [
  {
    id: "1",
    ref: "INV-1001",
    note: "Deposit",
    amount: 40,
    state: "open",
    due: "2026-12-01",
    paid: true,
  },
  {
    id: "2",
    ref: "INV-1002",
    note: "Balance",
    amount: 10,
    state: "late",
    due: "2026-12-09",
    paid: false,
  },
];

/** The selector of a body cell. */
const CELL = "[data-slot='table-cell']";

/** The body cells of a row, in column order. */
const cellsOf = (row: HTMLElement | undefined) => [...(row?.querySelectorAll(CELL) ?? [])];

/** The `data-type` of every body cell in a row, in column order. */
const typesOfRow = (rowIndex: number) => {
  const grid = screen.getByRole("grid", { name: "Invoices" });
  const row = within(grid).getAllByRole("row")[rowIndex + 1];
  return cellsOf(row).map((cell) => cell.getAttribute("data-type"));
};

/** A DataTable on an engine that hides the note column and puts the amount first. */
function ArrangedTyped() {
  const collection = useCollection({
    columns: TYPED,
    items: TYPED_ROWS,
    initialState: {
      columns: [
        { id: "amount" },
        { id: "ref" },
        { id: "note", isHidden: true },
        { id: "state" },
        { id: "due" },
        { id: "paid" },
      ],
    },
  });
  return <DataTable label="Invoices" collection={collection} />;
}

describe("DataTable column tools (web)", () => {
  it("gives every header a named menu", () => {
    render(<Harness />);
    for (const name of ["Order", "City", "Total"])
      expect(screen.getByRole("button", { name: `${name} options` })).toBeTruthy();
  });

  it("moves, pins and hides a column from its menu", () => {
    render(<Harness />);
    choose("Order", "Move towards end");
    expect(state()["order"]).toEqual(["city", "order", "total"]);
    choose("Total", "Pin to start");
    expect(state()["order"]).toEqual(["total:start", "city", "order"]);
    const header = screen.getAllByRole("columnheader")[0] as HTMLElement;
    expect(header.style.position).toBe("sticky");
    choose("City", "Hide column");
    expect(state()["order"]).toEqual(["total:start", "city:hidden", "order"]);
    expect(screen.queryByRole("columnheader", { name: /City/ })).toBeNull();
  });

  it("sorts, adds a sort key and groups from the menus", () => {
    render(<Harness />);
    choose("Total", "Sort descending");
    choose("Order", "Add to sort");
    expect(state()["sort"]).toEqual([
      { column: "total", direction: "descending" },
      { column: "order", direction: "ascending" },
    ]);
    const cells = screen.getAllByRole("rowheader").map((cell) => cell.textContent);
    expect(cells[0]).toContain("#1001");
    choose("City", "Group by this column");
    expect(state()["groupBy"]).toBe("city");
    expect(screen.getByText(/Riyadh · 2 rows/)).toBeTruthy();
  });

  it("resizes a column from the keyboard: Resize column, the arrows, then Enter", async () => {
    render(<Harness />);
    choose("Total", "Resize column");
    await act(async () => {
      await new Promise((resolve) => {
        setTimeout(resolve, 400);
      });
    });
    // React Aria's resizer is a hidden slider; "Resize column" starts it, and its arrows step the width.
    const input = screen.getByLabelText(/^Resize Total/) as HTMLInputElement;
    act(() => input.focus());
    fireEvent.keyDown(input, { key: "ArrowRight" });
    fireEvent.keyUp(input, { key: "ArrowRight" });
    fireEvent.keyDown(input, { key: "Enter" });
    fireEvent.keyUp(input, { key: "Enter" });
    await act(async () => {});
    expect(state()["width"]).toBeGreaterThan(120);
  });

  it("draws the engine's hidden columns, sort and density", () => {
    render(<Arranged />);
    const grid = screen.getByRole("grid", { name: "Orders" });
    expect(
      within(grid)
        .getAllByRole("columnheader")
        .map((cell) => cell.textContent),
    ).toEqual(["Order", "Total"]);
    expect(
      within(grid).getByRole("columnheader", { name: /Total/ }).getAttribute("aria-sort"),
    ).toBe("ascending");
    expect(within(grid).getAllByRole("rowheader")[0]?.textContent).toContain("#1002");
  });

  describe("data-type on the cells", () => {
    it("sets the column's type on each of its cells, and text for a column that sets none", () => {
      render(<DataTable label="Invoices" items={TYPED_ROWS} columns={TYPED} />);
      expect(typesOfRow(0)).toEqual(["text", "text", "number", "choice", "date", "boolean"]);
      expect(typesOfRow(1)).toEqual(["text", "text", "number", "choice", "date", "boolean"]);
    });

    it("follows a hidden column and a reorder, since each cell carries its own column's type", () => {
      render(<ArrangedTyped />);
      expect(typesOfRow(0)).toEqual(["number", "text", "choice", "date", "boolean"]);
    });

    it("keeps the row header an ordinary cell: still a rowheader, typed like the others", () => {
      render(<DataTable label="Invoices" items={TYPED_ROWS} columns={TYPED} />);
      const headers = screen.getAllByRole("rowheader");
      expect(headers.map((cell) => cell.textContent)).toEqual(["INV-1001", "INV-1002"]);
      // This shows only that the row header is a cell like any other; it does not tell an id from a name.
      expect(headers.map((cell) => cell.getAttribute("data-type"))).toEqual(["text", "text"]);
    });

    it("hands renderCell the column as the app gave it, with no type added", () => {
      const seen: CollectionColumn[] = [];
      render(
        <DataTable
          label="Invoices"
          items={TYPED_ROWS}
          columns={TYPED}
          renderCell={(item, column) => {
            seen.push(column as CollectionColumn);
            return String(item[column.id as keyof typeof item]);
          }}
        />,
      );
      const ref = seen.find((column) => column.id === "ref");
      expect(ref).toBeDefined();
      expect("type" in (ref ?? {})).toBe(false);
      expect(seen.find((column) => column.id === "amount")?.type).toBe("number");
    });

    it("keeps the slot, the alignment and the wrapping each cell drew before the attribute", () => {
      render(<DataTable label="Invoices" items={TYPED_ROWS} columns={TYPED} />);
      const grid = screen.getByRole("grid", { name: "Invoices" });
      const amount = grid.querySelector(`${CELL}[data-type='number']`);
      expect(amount?.getAttribute("class")).toContain("text-end");
      // A column that wraps still draws its own wrapping element inside the cell.
      const note = grid.querySelector(`${CELL}[data-type='text'] .whitespace-normal`);
      expect(note?.textContent).toBe("Deposit");
    });

    it("sets no type on the columns the table adds itself, the row menu and the disclosure", () => {
      render(
        <IconRegistryProvider registry={icons}>
          <DataTable
            label="Invoices"
            items={TYPED_ROWS}
            columns={TYPED}
            rowActions={() => [{ id: "open", label: "Open" }]}
            renderRowDetail={() => <p>Detail</p>}
          />
        </IconRegistryProvider>,
      );
      const grid = screen.getByRole("grid", { name: "Invoices" });
      const row = within(grid).getAllByRole("row")[1];
      const types = cellsOf(row).map((cell) => cell.getAttribute("data-type"));
      // The disclosure cell first and the actions cell last carry none; the six data cells between them do.
      expect(types[0]).toBeNull();
      expect(types.at(-1)).toBeNull();
      expect(types.slice(1, -1)).toEqual(["text", "text", "number", "choice", "date", "boolean"]);
    });
  });
});
