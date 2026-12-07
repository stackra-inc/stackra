/**
 * Stackra file contract:
 * Purpose: tests of the customer-facing site chrome in the DocsConfig (launch checklist items A28 and A31): the
 *          customer tab leads with the create path and lists the disclosure policy, the navbar links the status and
 *          support hosts and its one button opens the create path, and the footer's security group links the
 *          disclosure page and security.txt by its full URL (the Worker answers it, so the static site has no file
 *          there for a site path to reach).
 * Boundary: test only; reads the site's DocsConfig and writes nothing.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0514; RFC 9116; launch checklist items A28 and A31.
 */
import { describe, expect, it } from "@stackra/testing";

import { StackraDocsConfig } from "#config/docs.config";

describe("the docs site's customer chrome", () => {
  const config = new StackraDocsConfig();

  it("leads the customer tab with the create path and lists the disclosure policy", () => {
    const customers = config.navigation.find((tab) => tab.tab === "For customers");
    const pages = customers?.groups.flatMap((group) => group.pages) ?? [];
    expect(pages[0]).toBe("customers/create");
    expect(pages).toEqual(expect.arrayContaining(["customers/install", "customers/disclosure"]));
  });

  it("links the status and support hosts from the navbar, with the create path as its button", () => {
    expect(config.navbar.links).toEqual([
      { label: "Status", href: "https://status.figentra.com" },
      { label: "Support", href: "https://support.figentra.com" },
    ]);
    expect(config.navbar.primary.href).toBe("/customers/create");
  });

  it("links the disclosure policy and security.txt from the footer's security group", () => {
    const security = config.footer.links.find((group) => group.header === "Security");
    expect(security?.items.map((item) => item.href)).toEqual([
      "/customers/security",
      "/customers/disclosure",
      "https://docs.stackra.figentra.com/.well-known/security.txt",
    ]);
  });
});
