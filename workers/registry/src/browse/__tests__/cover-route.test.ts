/**
 * Stackra file contract:
 * Purpose: end-to-end tests of the cards' covers over the registry fakes (STA-3826): an open package's declared cover
 *          is served from its tarball with its media type, a year's caching, `nosniff` and a sandboxing CSP, then kept
 *          in R2 and read from there; the namespace page shows it through a same-origin `<img>` under the page's
 *          `img-src 'self'`; a Pro package, an internal one, a version that declares nothing, a missing file, an
 *          oversized file and a non-GET method get no cover; cards stay the same four bands on every page.
 * Boundary: test only; D1 is node:sqlite with the real migrations, everything else in memory.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0453 (decisions 5 and 13); STA-3826.
 */
import { createTestRegistry, PRO_CLAIMS } from "#src/__tests__/fixtures/registry.fixture";

type Registry = Awaited<ReturnType<typeof createTestRegistry>>;

/** The bytes of the declared cover (a stand-in: the route serves whatever the file holds). */
const COVER = "PNG-BYTES-OF-THE-CORE-COVER";

const CORE = {
  name: "@stackra/core",
  version: "0.1.0",
  license: "MIT",
  description: "Core kernel. More text the card never shows.",
  stackra: { kind: "package", category: "foundation", cover: "./assets/cover.png" },
};
const QUEUE = {
  name: "@stackra/queue",
  version: "0.1.0",
  license: "MIT",
  description: "Jobs",
  stackra: { kind: "package", category: "runtime", icon: "assets/missing.svg" },
};
const PRO = {
  name: "@stackra-pro/sync",
  version: "0.1.0",
  license: "SEE LICENSE IN LICENSE",
  description: "Sync engine",
  stackra: { kind: "package", category: "data", cover: "cover.png" },
};

/** A browser's Accept header: only it gets the HTML pages. */
const BROWSER = "text/html,application/xhtml+xml,*/*;q=0.8";

describe("card covers", () => {
  let registry: Registry;

  beforeEach(async () => {
    registry = await createTestRegistry();
    expect((await registry.publish(CORE, { files: { "assets/cover.png": COVER } })).status).toBe(
      201,
    );
    expect((await registry.publish(QUEUE)).status).toBe(201);
    expect(
      (
        await registry.publish(PRO, {
          files: { "cover.png": "PRO-COVER", LICENSE: "commercial" },
          repository: "stackra-inc/stackra-pro",
          claims: PRO_CLAIMS,
        })
      ).status,
    ).toBe(201);
  });

  it("serves an open package's declared cover from its tarball, then from R2", async () => {
    const first = await registry.request("/-/stackra/v1/cover/@stackra/core/0.1.0");
    expect(first.status).toBe(200);
    expect(await first.text()).toBe(COVER);
    expect(first.headers.get("content-type")).toBe("image/png");
    expect(first.headers.get("cache-control")).toBe("public, max-age=31536000, immutable");
    expect(first.headers.get("x-content-type-options")).toBe("nosniff");
    expect(first.headers.get("content-security-policy")).toBe(
      "default-src 'none'; style-src 'unsafe-inline'; sandbox",
    );
    // The extracted file is kept once, after the answer.
    await Promise.all(registry.deferred);
    expect(registry.tarballs.objects.has("covers/@stackra/core/0.1.0")).toBe(true);

    // The second read streams the kept copy and never opens the tarball.
    registry.tarballs.calls.length = 0;
    const second = await registry.request("/-/stackra/v1/cover/@stackra/core/0.1.0");
    expect(await second.text()).toBe(COVER);
    expect(registry.tarballs.calls.map((call) => call.args[0])).toEqual([
      "covers/@stackra/core/0.1.0",
    ]);
  });

  it("serves no cover for Pro, unknown, undeclared, missing or oversized files", async () => {
    for (const token of [undefined, "stkl_anything"])
      expect(
        (
          await registry.request(
            "/-/stackra/v1/cover/@stackra-pro/sync/0.1.0",
            token === undefined ? {} : { token },
          )
        ).status,
      ).toBe(404);
    for (const path of [
      "/-/stackra/v1/cover/@stackra/core/9.9.9",
      "/-/stackra/v1/cover/@stackra/none/0.1.0",
      // Declares an icon that is not in its tarball.
      "/-/stackra/v1/cover/@stackra/queue/0.1.0",
    ])
      expect((await registry.request(path)).status).toBe(404);

    // A cover larger than REGISTRY_MAX_COVER_BYTES is not served.
    const small = await createTestRegistry({ maxCoverBytes: 4 });
    await small.publish(CORE, { files: { "assets/cover.png": COVER } });
    expect((await small.request("/-/stackra/v1/cover/@stackra/core/0.1.0")).status).toBe(404);
  });

  it("answers GET only", async () => {
    const response = await registry.request("/-/stackra/v1/cover/@stackra/core/0.1.0", {
      method: "POST",
      body: {},
    });
    expect(response.status).toBe(405);
  });

  it("shows the declared cover through a same-origin image the page's CSP allows", async () => {
    const response = await registry.request("/@stackra", { accept: BROWSER });
    const html = await response.text();
    expect(html).toContain(
      '<img class="cover-img" src="/-/stackra/v1/cover/@stackra/core/0.1.0" alt="" loading="lazy" decoding="async">',
    );
    // The queue's declared icon is linked too; its 404 leaves the tile empty over the generated pattern.
    expect(html).toContain('src="/-/stackra/v1/cover/@stackra/queue/0.1.0"');
    expect(response.headers.get("content-security-policy")).toMatch(/img-src 'self'/);
    expect(html).not.toMatch(/<img[^>]+src="(https?:)?\/\//);
    // The card shows the first sentence only.
    expect(html).toContain(">Core kernel.</p>");
    expect(html).not.toContain("More text the card never shows.");
  });

  it("never links a Pro package's files, on its namespace page or in search results", async () => {
    for (const path of ["/@stackra-pro", "/?q=sync"]) {
      const html = await (await registry.request(path, { accept: BROWSER })).text();
      expect(html).toContain("@stackra-pro/sync");
      expect(html).not.toContain("/-/stackra/v1/cover/@stackra-pro");
      expect(html).toContain('<span class="badge licence pro">Pro</span>');
    }
  });

  it("gives every card on a page the same bands, in order", async () => {
    for (const path of ["/@stackra", "/?q=s", "/ar/@stackra"]) {
      const html = await (await registry.request(path, { accept: BROWSER })).text();
      const cards = html.split('<li class="card item-card">').slice(1);
      expect(cards.length).toBeGreaterThan(0);
      for (const card of cards) {
        const bands = [...card.matchAll(/^<div class="(cover|body|action|foot)"/gm)].map(
          (match) => match[1],
        );
        expect(bands).toEqual(["cover", "body", "action", "foot"]);
        expect(card).toMatch(/<button type="button" class="copy icon"[^>]+aria-label="[^"]+"/);
      }
    }
  });
});
