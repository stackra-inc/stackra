/**
 * Stackra file contract:
 * Purpose: unit tests of `lintBoard`, ported from the stackra-design kit's checker regressions: TypeScript off
 *          switches (SW-12), raw colours and what is not one (SW-15), empty boards (SW-31), unspaced and dynamic
 *          imports (SW-32), an aliased Icon (SW-33), `color` on the colour components (SW-35), token-scale class names
 *          (SW-34), the import allow-list by file role (STA-3015), literal sizes (STA-3016), one main action counted
 *          only among buttons that draw together (STA-3017), and unknown icon names with close names.
 * Boundary: test only; pure text, no file is read.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); STA-3660.
 */
import { describe, expect, it } from "@stackra/testing";

import { lintBoard } from "#node/design/functions/lint-board.function";

const ICONS = new Set(["check", "list", "circle-check"]);

/** Lints a source as the file `name`, with the default icon names. */
const lintText = (name: string, source: string) => lintBoard(name, source, ICONS);
const rulesOf = (findings: readonly { rule: string }[]) => findings.map((finding) => finding.rule);

/** The raw-colour findings of a `.ts` source. */
const colours = (source: string) => lintText("c.ts", source).filter((f) => f.rule === "raw-colour");

/** A board that imports with `head` and draws `<tag name="sigma" />`. */
const iconBoard = (head: string, tag: string) =>
  `${head}\nexport const Board = () => <${tag} name="sigma" />;\n`;

/** The class-name findings of a board whose `Center` takes `className=value`. */
const classes = (value: string) =>
  lintText("a.board.tsx", `export const B = () => <Center className=${value} />;\n`).filter(
    (f) => f.rule === "class-name",
  );

/** The body lines (from 1) of the main-action warnings of a board function with `body`. */
const warned = (body: string): number[] =>
  lintText("a.board.tsx", `export function Board(props: P) {\n${body}\n}\n`)
    .filter((f) => f.rule === "main-action")
    .map((f) => f.line - 1);

describe("lintBoard", () => {
  it("errs on @ts directives, warns on as any, and reads neither in strings or comments (SW-12)", () => {
    const source = [
      "// @ts-nocheck",
      "export const a = 1; // @ts-ignore",
      "/* @ts-expect-error */",
      "export const b = (x as any).y;",
      'export const text = "@ts-ignore is a word here, and so is treat as any other";',
      "// as any in a comment is prose",
    ].join("\n");
    const findings = lintText("a.ts", source);

    expect(
      findings.filter((f) => f.rule === "ts-directive").map((f) => [f.line, f.severity]),
    ).toEqual([
      [1, "error"],
      [2, "error"],
      [3, "error"],
    ]);
    expect(findings.filter((f) => f.rule === "as-any").map((f) => [f.line, f.severity])).toEqual([
      [4, "warning"],
    ]);
  });

  it("finds raw colours in their real forms, and an order number or a tag is not one (SW-15)", () => {
    for (const source of [
      'export const c = { color: "#16a34a" };',
      'export const c = "#fff";',
      'export const c = "1px solid #fff";',
      'export const c = "Total #0a1b2c";',
      'export const c = "shadow-[0_0_0_1px_#fff]";',
      'export const c = "bg-[#fff]";',
      'export const c = "text-red-500";',
      'export const c = "bg-mauve-500";',
      'export const c = "text-white";',
      "export const c = rgb(1, 2, 3);",
    ])
      expect(colours(source), source).toHaveLength(1);
    for (const source of [
      'export const c = "Order #1042";',
      'export const c = "Tag #fade";',
      'export const c = "Ticket #1042 and #2087 are open";',
      'export const c = "see https://example.com/page#fff";',
      'export const c = "bg-card text-muted";',
    ])
      expect(colours(source), source).toEqual([]);
  });

  it("errs on an empty board and warns on one that exports nothing (SW-31)", () => {
    expect(lintText("a.board.tsx", "  \n").map((f) => [f.rule, f.severity])).toEqual([
      ["empty-board", "error"],
    ]);
    expect(lintText("a.board.tsx", "const x = 1;\n").map((f) => [f.rule, f.severity])).toEqual([
      ["empty-board", "warning"],
    ]);
    expect(lintText("a.board.tsx", "export const x = 1;\n")).toEqual([]);
  });

  it("refuses unspaced imports, re-exports, backtick dynamic imports and require (SW-32)", () => {
    const source = [
      'import{A}from"lodash";',
      'export*from"left-pad";',
      "const m = await import(`chart.js`);",
      'const r = require("fs");',
      'import { ok } from "react";',
      'import type{T}from"@stackra/ui/react";',
      'import { rel } from "./model.ts";',
      '// import { c } from "in-a-comment";',
      'export const note = "import { d } from \\"in-a-string\\"";',
    ].join("\n");
    const found = lintText("a.ts", source).filter((f) => f.rule === "import-allowlist");

    expect(found.map((f) => f.line)).toEqual([1, 2, 3, 4]);
    expect(found.map((f) => /Import "([^"]+)"/.exec(f.message)?.[1])).toEqual([
      "lodash",
      "left-pad",
      "chart.js",
      "fs",
    ]);
  });

  it("checks the name of an Icon imported under another name or through a namespace (SW-33)", () => {
    const rules = (source: string) => rulesOf(lintText("a.board.tsx", source));

    expect(rules(iconBoard('import { Icon as I } from "@stackra/ui/react";', "I"))).toEqual([
      "unknown-icon",
    ]);
    expect(rules(iconBoard('import * as UI from "@stackra/ui/react";', "UI.Icon"))).toEqual([
      "unknown-icon",
    ]);
    expect(rules(iconBoard('import { Icon } from "@stackra/ui/react";', "Icon"))).toEqual([
      "unknown-icon",
    ]);
    expect(
      lintText(
        "a.board.tsx",
        'import { Icon as I } from "@stackra/ui/react";\nexport const B = () => <I name="check" />;\n',
      ),
    ).toEqual([]);
    const close = lintText("a.ts", 'export const items = [{ icon: "check-circle" }];\n');
    expect(close[0]?.message).toMatch(/Close: circle-check/);
  });

  it("takes color on the colour components and maps it elsewhere (SW-35)", () => {
    const head = 'import { ColorSwatch, ColorField, Chip } from "@stackra/ui/react";\n';
    const body = (jsx: string) =>
      `${head}export const B = ({ value }: { value: string }) => (<>${jsx}</>);\n`;

    expect(
      lintText("a.board.tsx", body("<ColorSwatch color={value} /><ColorField color={value} />")),
    ).toEqual([]);
    expect(rulesOf(lintText("a.board.tsx", body("<Chip color={value} />")))).toEqual(["prop-map"]);
    expect(
      rulesOf(
        lintText("a.board.tsx", "export const B = () => <Button onClick={go} isPending />;\n"),
      ),
    ).toEqual(["prop-map", "prop-map"]);
  });

  it("passes token-scale classes, warns on others and errs on physical sides and arbitrary values (SW-34)", () => {
    expect(classes('"py-8 h-4 w-full md:px-4 -mt-2 gap-x-2 w-1/2 max-w-prose ps-4 me-2"')).toEqual(
      [],
    );
    expect(classes('"rounded-lg bg-card"').map((f) => f.severity)).toEqual(["warning"]);
    for (const value of [
      '"ml-4"',
      '"pr-2"',
      '"border-l-2"',
      '"rounded-l"',
      '"text-left"',
      '"space-x-2"',
      '"w-[200px]"',
    ])
      expect(
        classes(value).map((f) => f.severity),
        value,
      ).toEqual(["error"]);
    expect(classes("{cls}").map((f) => f.severity)).toEqual(["warning"]);
  });

  it("errs on raw elements and inline styles, naming the component to use", () => {
    const found = lintText(
      "a.board.tsx",
      "export const B = () => <div style={{ gap: 4 }}><button /></div>;\n",
    );

    expect(rulesOf(found)).toEqual(["raw-element", "inline-style", "raw-element"]);
    expect(found[0]?.message).toMatch(/Use Stack, Cluster, Grid, Card or Section/);
    expect(found[2]?.message).toMatch(/Use Button or IconButton/);
  });

  it("allows the contracts, rich text and date entries, and react-dom/client only outside a board (STA-3015)", () => {
    const allowed = ["@stackra/ui/contracts", "@stackra/ui/rich-text", "@internationalized/date"];
    const source = `${allowed.map((from, index) => `import { v${index} } from "${from}";`).join("\n")}\nexport const n = 1;\n`;
    for (const name of ["a.board.tsx", "boards/orders/orders.model.ts"])
      expect(
        lintText(name, source).filter((f) => f.rule === "import-allowlist"),
        name,
      ).toEqual([]);
    const refused = lintText(
      "a.board.tsx",
      'import { x } from "@stackra/ui/testing";\nimport { z } from "@stackra/ui";\nexport const n = 1;\n',
    );
    expect(refused.map((f) => /Import "([^"]+)"/.exec(f.message)?.[1])).toEqual([
      "@stackra/ui/testing",
      "@stackra/ui",
    ]);

    const mount =
      'import { createRoot } from "react-dom/client";\nexport const mount = (el: HTMLElement) => createRoot(el);\n';
    expect(
      lintText("console/main.tsx", mount).filter((f) => f.rule === "import-allowlist"),
    ).toEqual([]);
    for (const name of ["orders.board.tsx", "boards/orders/index.ts"])
      expect(
        lintText(name, mount).filter((f) => f.rule === "import-allowlist"),
        name,
      ).toHaveLength(1);
  });

  it("warns on a plain number size and errs on one with a unit, leaving 0, percentages and code alone (STA-3016)", () => {
    const board = [
      'export const columns = [{ id: "a", width: 132 }, { id: "b", maxHeight: "30rem" }, { id: "c", width: 0 }, { id: "d", width: "100%" }, { id: "e", width: w }];',
      "export const B = () => (",
      "  <Stack>",
      "    <Avatar size={176} />",
      "    <Sparkline height={28} />",
      '    <Grid minItemWidth={240} gap="md" />',
      '    <Image width="320px" />',
      '    <Avatar size="md" />',
      "    <DataTable pageSize={20} columns={3} lineClamp={2} width={w} minWidth={0} />",
      "  </Stack>",
      ");",
      'export const note = "height: 888";',
    ].join("\n");
    const found = lintText("a.board.tsx", board)
      .filter((f) => f.rule === "literal-size")
      .map((f) => `${f.line} ${f.severity} ${/Literal size "(.+?)"\. /.exec(f.message)?.[1]}`)
      .toSorted();

    expect(found).toEqual([
      '1 error maxHeight: "30rem"',
      "1 warning width: 132",
      "4 warning size={176}",
      "5 warning height={28}",
      "6 warning minItemWidth={240}",
      '7 error width="320px"',
    ]);
    expect(
      lintText("a.fixtures.ts", "export const athlete = { height: 178, size: 482113 };\n").filter(
        (f) => f.rule === "literal-size",
      ),
    ).toEqual([]);
  });

  it("counts a second main action only where both can draw together (STA-3017)", () => {
    const core = '<Button variant="core">Go</Button>';

    expect(
      warned(`  return (\n    <Stack>\n      ${core}\n      ${core}\n    </Stack>\n  );`),
    ).toEqual([4]);
    expect(
      warned(
        `  return (\n    <Stack>\n      {a && ${core}}\n      {b && ${core}}\n    </Stack>\n  );`,
      ),
    ).toEqual([4]);
    // An overlay's own main action, against the page's.
    expect(
      warned(
        `  return (\n    <Stack>\n      ${core}\n      <Drawer isOpen>\n        <Drawer.Footer>\n          ${core}\n        </Drawer.Footer>\n      </Drawer>\n    </Stack>\n  );`,
      ),
    ).toEqual([]);
    expect(
      warned(
        `  return (\n    <Stack>\n      ${core}\n      <Modal footer={${core}} />\n    </Stack>\n  );`,
      ),
    ).toEqual([]);
    expect(
      warned(
        `  return (\n    <Stack>\n      <Drawer>${core}</Drawer>\n      ${core}\n      ${core}\n    </Stack>\n  );`,
      ),
    ).toEqual([5]);
    // Separate returns of one function, and the arms of a ternary.
    expect(
      warned(
        `  if (props.done) {\n    return (\n      <Result actions={${core}} />\n    );\n  }\n  return (\n    <Form>\n      ${core}\n    </Form>\n  );`,
      ),
    ).toEqual([]);
    expect(warned(`  return <Stack>{props.done ? ${core} : ${core}}</Stack>;`)).toEqual([]);
    expect(
      warned(`  return <Stack>{props.done ? <Stack>${core}${core}</Stack> : null}</Stack>;`),
    ).toEqual([1]);
    expect(
      warned(
        `  return <Stack>{props.a?.b ?? "x"}${core}<Text>{props.a ? "yes: sure?" : "no"}</Text>${core}</Stack>;`,
      ),
    ).toEqual([1]);
  });
});
