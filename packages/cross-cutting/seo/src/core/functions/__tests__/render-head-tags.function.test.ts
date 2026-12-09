/**
 * Stackra file contract:
 * Purpose: unit tests of `renderHeadTags`: one element per line, attribute values and the title escaped, a JSON-LD
 *          script written as its escaped text, and the refusal of a script text that could close its element or an
 *          attribute name that is not a plain name.
 * Boundary: test only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0301 (decision 4); STA-3788.
 */
import { describe, expect, it } from "@stackra/testing";

import { renderHeadTags } from "#core/functions/render-head-tags.function";
import { serializeJsonLd } from "#core/functions/serialize-json-ld.function";

describe("renderHeadTags", () => {
  it("writes one element per line with escaped values", () => {
    expect(
      renderHeadTags([
        { tag: "title", attributes: {}, text: 'Tom & "Jerry" <3' },
        { tag: "meta", attributes: { property: "og:title", content: `It's <b>` } },
        { tag: "link", attributes: { rel: "canonical", href: "https://acme.test/?a=1&b=2" } },
      ]),
    ).toBe(
      "<title>Tom &amp; &quot;Jerry&quot; &lt;3</title>\n" +
        '<meta property="og:title" content="It&#39;s &lt;b&gt;">\n' +
        '<link rel="canonical" href="https://acme.test/?a=1&amp;b=2">',
    );
  });

  it("writes a JSON-LD block as the escaper left it", () => {
    const text = serializeJsonLd({ "@type": "Thing", name: "</script><script>alert(1)" });
    const html = renderHeadTags([
      { tag: "script", attributes: { type: "application/ld+json" }, text },
    ]);
    expect(html).toBe(`<script type="application/ld+json">${text}</script>`);
    expect(html.match(/<\/script>/g)).toHaveLength(1);
  });

  it("refuses a script text that closes its element and a bad attribute name", () => {
    expect(() => renderHeadTags([{ tag: "script", attributes: {}, text: "</script><b>" }])).toThrow(
      TypeError,
    );
    expect(() => renderHeadTags([{ tag: "meta", attributes: { 'x"><b': "1" } }])).toThrow(
      TypeError,
    );
  });
});
