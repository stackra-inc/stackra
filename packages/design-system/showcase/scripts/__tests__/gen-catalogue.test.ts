/**
 * Stackra file contract:
 * Purpose: unit tests of `genCatalogue` (STA-3297): the index row and the per-component record an agent reads from
 *          @stackra/ui, with the import line per platform (an entry's own subpath included), the English words, the
 *          API per platform and no module kit entry.
 * Boundary: in-memory inputs only; reads no file.
 * Runtime: node
 * Governing contract: STA-3297 ask 1 (the catalogue shipped inside @stackra/ui).
 */
import { describe, expect, it } from "vitest";

import { genCatalogue } from "../gen-catalogue.ts";
import type { ApiDoc } from "../../src/types/api-doc.type.ts";
import type { ComponentEntry } from "../../src/types/component-entry.type.ts";

const editor = {
  slug: "rich-text-editor",
  tier: "free",
  category: "inputs_and_forms",
  platforms: ["react", "native"],
  packageName: "@stackra/ui",
  exportName: "RichTextEditor",
  entryPoints: { react: "rich-text" },
  parts: ["RichTextEditor"],
  hero: {},
  examples: [{ id: "basic", card: true }],
  related: [],
  tokens: [],
  keywords: ["wysiwyg"],
} as ComponentEntry;
const kit = {
  ...editor,
  slug: "cart",
  exportName: "Cart",
  packageName: "@stackra/commerce",
} as ComponentEntry;

const api: ApiDoc = {
  key: "free/rich-text-editor",
  platform: "react",
  importLine: 'import { RichTextEditor } from "@stackra/ui/rich-text";',
  generatedFrom: {
    propsFiles: ["ui/src/react/rich-text-editor/rich-text-editor.props.ts"],
    hash: "abc",
  },
  parts: [
    {
      name: "RichTextEditor",
      props: [
        {
          name: "isReadOnly",
          type: "boolean",
          default: "false",
          required: false,
          description: "True to show the text without editing it.",
          source: "stackra",
          replaces: "editable",
        },
      ],
    },
  ],
};

const en = {
  component: {
    free: {
      rich_text_editor: {
        title: "Rich text editor",
        description: "Formatted text.",
        keywords: "editor, tiptap",
      },
    },
  },
  doc: {
    component: {
      free: { rich_text_editor: { what: "An editor.", when: "For long text.", rtl: "Mirrors." } },
    },
  },
};

const files = genCatalogue([editor, kit], [api], en);
const parse = (path: string): Record<string, unknown> =>
  JSON.parse(files.get(path) ?? "null") as Record<string, unknown>;

describe("genCatalogue", () => {
  it("lists every @stackra/ui component in the index, never a module kit's", () => {
    const index = parse("index.json");
    expect(index.package).toBe("@stackra/ui");
    expect(index.count).toBe(1);
    expect(index.components).toEqual([
      {
        category: "inputs_and_forms",
        description: "Formatted text.",
        file: "components/rich-text-editor.json",
        imports: {
          native: 'import { RichTextEditor } from "@stackra/ui/native";',
          react: 'import { RichTextEditor } from "@stackra/ui/rich-text";',
        },
        key: "free/rich-text-editor",
        keywords: ["wysiwyg", "editor", "tiptap"],
        name: "RichTextEditor",
        parts: ["RichTextEditor"],
        platforms: ["react", "native"],
        slug: "rich-text-editor",
        title: "Rich text editor",
      },
    ]);
    expect(files.has("components/cart.json")).toBe(false);
  });

  it("writes the record with guidance and the API per platform, without the generator's hash", () => {
    const record = parse("components/rich-text-editor.json");
    expect(record.guidance).toEqual({
      what: "An editor.",
      when: "For long text.",
      rtl: "Mirrors.",
    });
    const react = (record.api as Record<string, ApiDoc>).react;
    expect(react?.parts[0]?.props[0]).toMatchObject({ default: "false", replaces: "editable" });
    expect(react?.generatedFrom).toEqual({
      propsFiles: ["ui/src/react/rich-text-editor/rich-text-editor.props.ts"],
    });
    expect((record.api as Record<string, unknown>).native).toBeUndefined();
  });
});
