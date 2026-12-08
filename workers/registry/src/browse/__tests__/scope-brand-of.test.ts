/**
 * Stackra file contract:
 * Purpose: unit tests of `scopeBrandOf`, `homeScopeOf` and `homeHrefOf` (STA-3774): a scope's display JSON parsed
 *          with a fallback for every missing or bad value (titles, localised text, logo assets and inline SVG, colours,
 *          https links, hosts, order, kinds and "use" links), the counts summed, the licence rule carried (so an open,
 *          proprietary scope such as `@tanel` is labelled "Proprietary"), and the host that opens a namespace.
 * Boundary: pure; no D1.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0453 (decision 10); STA-3774.
 */
import { homeHrefOf } from "#src/browse/home-href";
import { scopeBrandOf } from "#src/browse/scope-brand-of";
import { homeScopeOf } from "#src/browse/home-scope-of";
import { STACKRA_WORDMARK_SVG } from "#src/constants/stackra-wordmark-svg.constant";
import type { ScopeRow } from "#src/interfaces/scope-row.interface";

/** A public scope row with a display value. */
const row = (
  display: unknown,
  readRule: "open" | "licensed" = "open",
): ScopeRow & { read_rule: "open" | "licensed" } => ({
  scope: "@acme",
  read_rule: readRule,
  licence_rule: "open-source",
  commercial_licence: "SEE LICENSE IN LICENSE",
  display:
    display === undefined ? null : typeof display === "string" ? display : JSON.stringify(display),
});

const SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1"><path d="M0 0h1v1z" fill="currentColor"/></svg>';

describe("scopeBrandOf", () => {
  it("falls back to the scope name for a missing or unreadable display", () => {
    for (const display of [undefined, "", "{not json", "[1,2]", "42"]) {
      const brand = scopeBrandOf(row(display), {});
      expect(brand.title).toEqual({ en: "@acme", ar: "@acme" });
      expect(brand.logoSvg).toBeNull();
      expect(brand.logoText).toEqual({ en: "@acme", ar: "@acme" });
      expect(brand.description).toBeNull();
      expect(brand.order).toBe(1000);
      expect(brand.items).toBe(0);
    }
  });

  it("reads text in both locales, a plain string filling both and a missing Arabic falling back to English", () => {
    const brand = scopeBrandOf(row({ title: "Acme", description: { en: "Tools" } }), {});
    expect(brand.title).toEqual({ en: "Acme", ar: "Acme" });
    expect(brand.description).toEqual({ en: "Tools", ar: "Tools" });
    const both = scopeBrandOf(row({ description: { en: "Tools", ar: "أدوات" } }), {});
    expect(both.description).toEqual({ en: "Tools", ar: "أدوات" });
  });

  it("takes a logo asset by key, or checked inline SVG, else the text fallback", () => {
    expect(scopeBrandOf(row({ logo: { asset: "stackra-wordmark" } }), {}).logoSvg).toBe(
      STACKRA_WORDMARK_SVG,
    );
    expect(scopeBrandOf(row({ logo: { asset: "toString" } }), {}).logoSvg).toBeNull();
    expect(scopeBrandOf(row({ logo: { svg: SVG } }), {}).logoSvg).toBe(SVG);
    expect(
      scopeBrandOf(row({ logo: { svg: `<svg><use href="#a"/></svg>` } }), {}).logoSvg,
    ).not.toBeNull();
    for (const svg of [
      "<svg><script>alert(1)</script></svg>",
      '<svg onload="x()"></svg>',
      '<svg><image href="https://evil.example/a.png"/></svg>',
      '<svg><use href="https://evil.example/a.svg#x"/></svg>',
      '<svg><a xlink:href="javascript:x()"></a></svg>',
      "<svg><foreignObject><div/></foreignObject></svg>",
      "<svg><style>@import url(https://evil.example/a.css)</style></svg>",
      '<svg><rect fill="url(https://evil.example/f)"/></svg>',
      "<svg></svg><script>x()</script>",
      "<div></div>",
      `<svg>${"x".repeat(70_000)}</svg>`,
    ])
      expect(scopeBrandOf(row({ logo: { svg }, title: "Acme" }), {}).logoSvg).toBeNull();
    expect(scopeBrandOf(row({ title: "Acme", logo: { text: "ACME" } }), {}).logoText).toEqual({
      en: "ACME",
      ar: "ACME",
    });
  });

  it("keeps only #hex and oklch() colours, https links and host names", () => {
    const brand = scopeBrandOf(
      row({
        colors: { accent: "#FF5F1F", ink: "oklch(0.145 0 0)", paper: "red; background: url(x)" },
        links: {
          docs: "https://acme.example/docs",
          github: "http://acme.example",
          gallery: "javascript:x()",
        },
        hosts: ["NPM.Acme.Example", "not a host", 3, "acme"],
      }),
      {},
    );
    expect(brand.accent).toBe("#FF5F1F");
    expect(brand.ink).toBe("oklch(0.145 0 0)");
    expect(brand.paper).toBeNull();
    expect(brand.docsUrl).toBe("https://acme.example/docs");
    expect(brand.githubUrl).toBeNull();
    expect(brand.galleryUrl).toBeNull();
    expect(brand.hosts).toEqual(["npm.acme.example"]);
  });

  it("reads kinds with their labels, install templates and https use links", () => {
    const brand = scopeBrandOf(
      row({
        kinds: {
          agent: {
            label: { en: "Teammates", ar: "الزملاء" },
            use: { url: "https://tanel.example/use?i={name}" },
          },
          template: {
            use: { url: "http://insecure.example" },
            install: "stackra add template {short}",
          },
          "Bad Kind": {},
        },
      }),
      { agent: 2, package: 3 },
    );
    expect(Object.keys(brand.kinds)).toEqual(["agent", "template"]);
    expect(brand.kinds.agent).toEqual({
      label: { en: "Teammates", ar: "الزملاء" },
      install: null,
      use: { url: "https://tanel.example/use?i={name}", label: null },
    });
    expect(brand.kinds.template?.use).toBeNull();
    expect(brand.kinds.template?.install).toBe("stackra add template {short}");
    expect(brand.items).toBe(5);
    expect(brand.access).toBe("open");
    expect(brand.licence).toBe("open-source");
  });

  it("carries a commercial licence rule, and keeps a placeholder in a use link", () => {
    const brand = scopeBrandOf(
      {
        ...row({
          links: { gallery: "https://app.tanel.figentra.com/gallery" },
          kinds: {
            workflow: {
              label: { en: "Workflow templates", ar: "قوالب سير العمل" },
              use: { url: "https://app.tanel.figentra.com/workflows/new?template={short}" },
            },
          },
        }),
        scope: "@tanel",
        licence_rule: "commercial",
      },
      {},
    );
    expect(brand.access).toBe("open");
    expect(brand.licence).toBe("commercial");
    expect(brand.galleryUrl).toBe("https://app.tanel.figentra.com/gallery");
    expect(brand.kinds.workflow?.use?.url).toBe(
      "https://app.tanel.figentra.com/workflows/new?template={short}",
    );
    expect(brand.kinds.workflow?.label).toEqual({
      en: "Workflow templates",
      ar: "قوالب سير العمل",
    });
  });
});

describe("homeScopeOf and homeHrefOf", () => {
  const stackra = scopeBrandOf(
    { ...row({ hosts: ["npm.stackra.figentra.com"] }), scope: "@stackra" },
    {},
  );
  const hosts = ["npm.figentra.com", "npm.stackra.figentra.com", "registry.figentra.com"];

  it("opens a namespace only on a served host its display names", () => {
    expect(homeScopeOf([stackra], hosts, "NPM.stackra.figentra.com")?.scope).toBe("@stackra");
    expect(homeScopeOf([stackra], hosts, "registry.figentra.com")).toBeNull();
    expect(homeScopeOf([stackra], ["npm.figentra.com"], "npm.stackra.figentra.com")).toBeNull();
  });

  it("links the all-namespaces home on the main host only from a namespace's own host", () => {
    expect(homeHrefOf({ hosts }, [stackra], "npm.stackra.figentra.com", "ar")).toBe(
      "https://npm.figentra.com/ar/",
    );
    expect(homeHrefOf({ hosts }, [stackra], "registry.figentra.com", "en")).toBe("/");
    expect(homeHrefOf({ hosts }, [stackra], "npm.figentra.com", "ar")).toBe("/ar/");
  });
});
