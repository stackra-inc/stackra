/**
 * Stackra file contract:
 * Purpose: unit tests of `parseRunway` for the root `surfaces` and `mobile` blocks: the product repositories' drafts
 *          (Bistro, Academy) parse; the `ops` surface holds only a declarative contribution (a shell, a component
 *          or a module path as a block fails); asset paths outside `assets/` fail; two canonical hosts, a repeated
 *          capability and a repository index used twice fail; an app runway takes per-tenant white-label variants; social
 *          sign-in without Apple fails with the guideline named.
 * Boundary: test only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0441 (decision 3, enforcement); ADR 0439; app-shells section 16
 *                     point 7; STA-863;
 *                     STA-1578.
 */
import { describe, expect, it } from "@stackra/testing";

import { RunwayInvalidError } from "#core/errors/runway-invalid.error";
import { parseRunway } from "#core/functions/parse-runway.function";

const ROOT = { version: 3, project: "bistro", environments: {} };

/** Bistro's draft blocks, as its root runway carries them. */
const SURFACES = {
  console: {
    shell: "os/console@3",
    host: "console.bistro",
    packages: ["@figentra/bistro-console-ui", "@figentra/bistro-kds-ui"],
  },
  till: { shell: "commerce/till@1", host: "till.bistro", packages: ["@figentra/bistro-till-ui"] },
  landing: { shell: "os/landing@1", host: "bistro", content: "assets/landing" },
  ops: { contributes: "@figentra/bistro-ops-ui" },
};

const STAFF = {
  template: "os/mobile@3",
  packages: ["@figentra/bistro-mobile-ui"],
  assets: "assets/mobile/staff",
  store: "assets/store/staff",
  identity: {
    name: { en: "Bistro Staff", ar: "بيسترو للموظفين" },
    ios: { bundleId: "com.figentra.bistro.staff", team: "figentra" },
    android: { package: "com.figentra.bistro.staff" },
    scheme: "bistro-staff",
    links: ["console.bistro.figentra.com"],
  },
  capabilities: ["scanner", "push", "printer"],
  stores: { apple: { account: "figentra" }, google: { account: "figentra" } },
  eas: { project: "ref:expo.projectId", channel: "production" },
};

/** The paths of the issues `run` throws. */
function issuePaths(run: () => unknown): string[] {
  try {
    run();
  } catch (error) {
    if (error instanceof RunwayInvalidError) return error.issues.map((issue) => issue.path);
    throw error;
  }
  throw new Error("expected a RunwayInvalidError");
}

const withSurfaces = (surfaces: unknown) => () => parseRunway("root", { ...ROOT, surfaces });
const withMobile = (mobile: unknown) => () => parseRunway("root", { ...ROOT, mobile });
/** A staff app whose white-label build needs `entitlement`. */
const whiteLabel = (entitlement: string) =>
  withMobile({ staff: { ...STAFF, whiteLabel: { entitlement } } });

/** Parses the staff app offering `providers` for social sign-in. */
const social = (providers: string[]) =>
  withMobile({ staff: { ...STAFF, signIn: { social: providers } } });

describe("parseRunway surfaces and mobile", () => {
  it("accepts a Stackra line's console with no packages and a static delivery, and refuses another delivery", () => {
    // The starter's root runway (ADR 0515 decision 2).
    const created = { console: { shell: "stackra/console@0", delivery: "static" } };
    expect(parseRunway("root", { ...ROOT, surfaces: created }).surfaces).toEqual(created);
    expect(
      issuePaths(withSurfaces({ console: { shell: "stackra/console@0", delivery: "ftp" } })),
    ).toEqual(["surfaces.console.delivery"]);
  });

  it("accepts Bistro's draft blocks and Academy's hosts, tablet and white-label", () => {
    const parsed = parseRunway("root", { ...ROOT, surfaces: SURFACES, mobile: { staff: STAFF } });
    expect(parsed.surfaces).toEqual(SURFACES);
    expect(parsed.mobile).toEqual({ staff: STAFF });

    const academy = parseRunway("root", {
      ...ROOT,
      project: "academy",
      product: { key: "academy" },
      surfaces: {
        landing: {
          shell: "os/landing@1",
          content: "assets/landing",
          packages: ["@figentra/academy-landing-blocks"],
          host: "academy",
          hosts: [{ host: "academy.example", canonical: true }],
        },
        portal: {
          shell: "os/portal@3",
          packages: ["@figentra/academy-family-ui"],
          host: "*.academy.example",
        },
      },
      mobile: {
        academy: {
          ...STAFF,
          assets: "assets/mobile/academy",
          tablet: true,
          whiteLabel: {
            entitlement: "academy.white_label",
            modes: ["managed", "bring-your-own"],
          },
        },
      },
    });
    expect(academy.mobile?.["academy"]?.whiteLabel?.modes).toEqual(["managed", "bring-your-own"]);
  });

  it("refuses a white-label entitlement that is not an entitlement key, at config load", () => {
    for (const malformed of [
      "entitlement:academy:white-label",
      "storefront",
      "Storefront.WhiteLabel",
      "storefront.white-label",
    ])
      expect(issuePaths(whiteLabel(malformed))).toEqual(["mobile.staff.whiteLabel.entitlement"]);
    expect(whiteLabel("storefront.white_label")).not.toThrow();
  });

  it("accepts a declarative ops contribution over registered blocks", () => {
    const ops = {
      contributes: {
        package: "@figentra/juristra-ops-ui",
        panels: [{ key: "matters", block: "os/table", props: { resource: "matters" } }],
        widgets: [{ key: "open_matters", block: "os/stat", title: "Open matters" }],
      },
    };

    expect(parseRunway("root", { ...ROOT, surfaces: { ops } }).surfaces?.ops).toEqual(ops);
  });

  it("refuses a non-declarative ops contribution", () => {
    expect(
      issuePaths(withSurfaces({ ops: { shell: "os/ops@1", contributes: "@figentra/x-ops" } })),
    ).toEqual(["surfaces.ops"]);
    const entry = (panel: unknown) =>
      withSurfaces({ ops: { contributes: { package: "@figentra/x-ops", panels: [panel] } } });
    expect(issuePaths(entry({ key: "a", block: "os/table", component: "./Panel.tsx" }))).toEqual([
      "surfaces.ops.contributes.panels.0",
    ]);
    expect(issuePaths(entry({ key: "a", block: "./Panel.tsx" }))).toEqual([
      "surfaces.ops.contributes.panels.0.block",
    ]);
    expect(issuePaths(entry({ key: "a", block: "@figentra/x-ops#Panel" }))).toEqual([
      "surfaces.ops.contributes.panels.0.block",
    ]);
  });

  it("refuses contributes on another surface, a missing shell and an unknown key", () => {
    expect(
      issuePaths(withSurfaces({ console: { shell: "os/console@3", contributes: "@figentra/x" } })),
    ).toEqual(["surfaces.console"]);
    expect(issuePaths(withSurfaces({ console: { host: "console.x" } }))).toEqual([
      "surfaces.console.shell",
    ]);
    expect(issuePaths(withSurfaces({ console: { shell: "console" } }))).toEqual([
      "surfaces.console.shell",
    ]);
  });

  it("refuses asset paths outside assets/", () => {
    expect(
      issuePaths(withSurfaces({ landing: { shell: "os/landing@1", content: "brand/landing" } })),
    ).toEqual(["surfaces.landing.content"]);
    expect(issuePaths(withMobile({ staff: { ...STAFF, assets: "assets/../secrets" } }))).toEqual([
      "mobile.staff.assets",
    ]);
    expect(issuePaths(withMobile({ staff: { ...STAFF, store: "/tmp/store" } }))).toEqual([
      "mobile.staff.store",
    ]);
  });

  it("refuses two canonical hosts, a repeated capability and an unknown app key", () => {
    const hosts = [
      { host: "a.com", canonical: true },
      { host: "b.com", canonical: true },
    ];
    expect(issuePaths(withSurfaces({ landing: { shell: "os/landing@1", hosts } }))).toEqual([
      "surfaces.landing.hosts",
    ]);
    expect(issuePaths(withMobile({ staff: { ...STAFF, capabilities: ["push", "push"] } }))).toEqual(
      ["mobile.staff.capabilities"],
    );
    expect(issuePaths(withMobile({ staff: { ...STAFF, flavour: "x" } }))).toEqual(["mobile.staff"]);
  });

  it("takes social sign-in with Apple and refuses it without Apple", () => {
    expect(social(["google", "apple"])().mobile?.["staff"]?.signIn).toEqual({
      social: ["google", "apple"],
    });
    expect(social([])().mobile?.["staff"]?.signIn).toEqual({ social: [] });
    expect(issuePaths(social(["google"]))).toEqual(["mobile.staff.signIn.social"]);
    expect(social(["google"])).toThrow(/App Store guideline 4\.8/);
  });

  it("refuses a repository index used twice in the lanes table", () => {
    const lanes = { portStep: 100, repos: { os: 0, commerce: 0 } };

    expect(
      issuePaths(() => parseRunway("root", { ...ROOT, environments: { dev: { lanes } } })),
    ).toEqual(["environments.dev.lanes.repos"]);
  });
});
