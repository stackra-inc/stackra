/**
 * Stackra file contract:
 * Purpose: unit tests of `runMobileJob`: a merge-started build writes the template checkout's Expo config and
 *          autolinking excludes from the runway app and the capability catalogue and starts `eas build` on the app's
 *          channel; a scope-started white-label build takes the variant identity; an unknown app, a missing store
 *          account, a mode the app does not offer and a variant of an app without white-label are refused; with
 *          `line`, the job checks the template line out from a local source, commits the written config and builds that
 *          commit, all through a dry-run runner; a merge-started iOS build without the Apple team type is refused
 *          before eas runs, and with it eas runs with the Apple team variables (STA-3701); an app built from an
 *          `app:mobile` member is packed from the repository into the checkout, its own folder untouched, with no line
 *          and no commit asked for (STA-3665). ADR 0545 decision 6, one test per check: a variant under the
 *          platform's App Store account is always refused (a recorded `apple-guidelines.json` and `buildOnly` change
 *          nothing); under its Google Play account while `playMemberBinaries` is off; under a scope's own account
 *          without the connection port or while a Connection is missing from the vault; while the App Store
 *          Connection's team is unknown, is the platform's or no platform team is named; while the listing does not
 *          name the member as seller and copyright holder, or no legal entity is recorded; while a distinctness
 *          question (the defaults, or the product's own) has no answer; every problem in one refusal; and the picker
 *          app, a product app without a variant, goes through the ordinary job. The Requirements Center gate (ADR 0545
 *          open question 3): a variant under a scope's own store account is refused without the gate or while it lists
 *          required items open (every store in one refusal), runs when it lists none, a `buildOnly` run is gated too,
 *          and the gate is never asked for a build without a variant or a platform-owned account. A template whose
 *          linked native modules lack an iOS purpose string, in the base config or a locale file, is refused before
 *          anything is written or built, including a module only `expo` brings in (`expo-file-system`, STA-3692);
 *          an Android-only app is not asked for an iOS purpose string.
 * Boundary: test only; runs in a temporary folder with a fake command runner and an in-memory connection lookup, so
 *           nothing reaches git, EAS or a vault.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0439 (decisions 2, 3 and 8, and enforcement); ADR 0545 (decision 6
 *                     and enforcement, open question 3); STA-3734; STA-3735.
 */
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "@stackra/testing";

import { RunwayInvalidError } from "#core/errors/runway-invalid.error";
import { RunwayUnresolvedError } from "#core/errors/runway-unresolved.error";
import { dryRunCommand } from "#node/functions/dry-run-command.function";
import { runMobileJob } from "#node/functions/run-mobile-job.function";
import type { CommandRunner } from "#node/types/command-runner.type";
import type { MobileConnectionLookup } from "#node/types/mobile-connection-lookup.type";
import type { MobileJobRequest } from "#node/types/mobile-job-request.type";
import type { MobileRequirementsGate } from "#node/types/mobile-requirements-gate.type";
import type { MobileStoreAccount } from "#node/types/mobile-store-account.type";

const SHA = "b".repeat(40);

const MANAGED: MobileStoreAccount[] = [
  { store: "app_store", owner: "platform", account: "figentra" },
  { store: "google_play", owner: "platform", account: "figentra" },
];

const OWN: MobileStoreAccount[] = [
  { store: "app_store", owner: "scope", connection: "conn_asc" },
  { store: "google_play", owner: "scope", connection: "conn_play" },
];

const APP = {
  template: "os/mobile@3",
  store: "assets/store/shopper",
  identity: {
    name: { en: "Commerce" },
    ios: { bundleId: "com.figentra.commerce.shopper", team: "ABCDE12345" },
    android: { package: "com.figentra.commerce.shopper" },
  },
  capabilities: ["push"],
  stores: { apple: { account: "figentra" }, google: { account: "figentra" } },
  // The Apple team type completes the build's non-interactive EAS sequence (STA-3701).
  eas: {
    project: "0f8c2b1e-5d3a-4c7b-9e21-6a4d8f0b3c57",
    channel: "production",
    appleTeamType: "COMPANY_OR_ORGANIZATION",
  },
  // Figentra's Apple team is FGNTRA1234; a member's own App Store Connection may never belong to it.
  whiteLabel: { modes: ["managed", "bring-your-own"], platform: { appleTeams: ["FGNTRA1234"] } },
};

/** The member's own Apple team, which is not the platform's. */
const MEMBER_TEAM = "ACME000001";

let repository: string;
let templateDir: string;
let calls: string[];

/** A runner that answers git with the release commit and eas build with two build ids. */
const run: CommandRunner = async (command, args) => {
  calls.push([command, ...args].join(" "));
  if (command === "git") return `${SHA}\n`;
  return JSON.stringify([{ id: "build-ios" }, { id: "build-android" }]);
};

/** Writes the root runway with `mobile.shopper` set to `app`. */
function writeRoot(app: unknown): void {
  writeFileSync(
    join(repository, "runway.yaml"),
    JSON.stringify({ version: 3, project: "commerce", environments: {}, mobile: { shopper: app } }),
  );
}

/** A gate that finds nothing open, and records each query it was asked. */
function openGate(queries: unknown[] = []): MobileRequirementsGate {
  return async (query) => {
    queries.push(query);
    return [];
  };
}

/**
 * A connection lookup that finds the scope's two Connections (the App Store one in `team`, or in no team when `team`
 * is null), and records each query. `missing` lists the Connection ids the vault does not hold.
 */
function connected(
  options: { team?: string | null; missing?: readonly string[]; queries?: unknown[] } = {},
): MobileConnectionLookup {
  const { team = MEMBER_TEAM, missing = [], queries = [] } = options;
  return async (query) => {
    queries.push(query);
    if (missing.includes(query.connection)) return null;
    return query.store === "app_store" && team !== null ? { team } : {};
  };
}

/** Every default distinctness question, answered. */
const ANSWERS = {
  name_and_brand: "Acme's own name and logo",
  own_content: "Acme's catalogue and pages",
  features: "Loyalty and gift cards on, bookings off",
  support_url: "https://acme.example/support",
  privacy_url: "https://acme.example/privacy",
};

/**
 * A white-label variant for one member scope (a scope public id, as the gate expects), whose member and listing pass
 * every ADR 0545 check.
 */
const VARIANT = {
  scope: "scp_01jab3k4m5n6p7q8r9s0t1v2a1",
  identity: { name: { en: "Acme" } },
  member: { legalName: "Acme Trading LLC" },
  listing: {
    seller: "Acme Trading LLC",
    copyright: "© 2026 Acme Trading LLC",
    distinctness: ANSWERS,
  },
};

/** The message of the error `promise` rejects with ("" when it resolves). */
async function refusalOf(promise: Promise<unknown>): Promise<string> {
  return promise.then(
    () => "",
    (error: Error) => error.message,
  );
}

/** A request for the shopper app with `overrides`. */
function request(overrides: Partial<MobileJobRequest> = {}): MobileJobRequest {
  return {
    repository,
    app: "shopper",
    templateDir,
    sha: SHA,
    environment: "production",
    stores: MANAGED,
    connections: connected(),
    run,
    ...overrides,
  };
}

/** The paths of the RunwayInvalidError `promise` rejects with. */
async function issuePaths(promise: Promise<unknown>): Promise<string[]> {
  try {
    await promise;
  } catch (error) {
    if (error instanceof RunwayInvalidError) return error.issues.map((issue) => issue.path);
    throw error;
  }
  throw new Error("expected a RunwayInvalidError");
}

/** An own-account request that passes every ADR 0545 check, with `overrides`. */
function own(overrides: Partial<MobileJobRequest> = {}): MobileJobRequest {
  return request({ stores: OWN, variant: VARIANT, requirements: openGate(), ...overrides });
}

/** Writes the root runway with the product's `playMemberBinaries` setting. */
function withPlay(playMemberBinaries: boolean): void {
  writeRoot({
    ...APP,
    whiteLabel: { ...APP.whiteLabel, platform: { appleTeams: ["FGNTRA1234"], playMemberBinaries } },
  });
}

/** An own-account request whose listing has `patch` applied. */
function listing(patch: Partial<typeof VARIANT.listing>): MobileJobRequest {
  return own({ variant: { ...VARIANT, listing: { ...VARIANT.listing, ...patch } } });
}

/** An own-account request whose listing records `distinctness`. */
function answers(distinctness: Record<string, string>): MobileJobRequest {
  return own({ variant: { ...VARIANT, listing: { ...VARIANT.listing, distinctness } } });
}

beforeEach(() => {
  calls = [];
  repository = mkdtempSync(join(tmpdir(), "stackra-mobile-job-"));
  templateDir = join(repository, ".stackra", "mobile");
  mkdirSync(templateDir, { recursive: true });
  writeRoot(APP);
  writeFileSync(
    join(templateDir, "app.json"),
    JSON.stringify({
      expo: {
        name: "Template",
        slug: "template",
        plugins: ["expo-router"],
        ios: { infoPlist: { NSCameraUsageDescription: "Scan" } },
      },
    }),
  );
  writeFileSync(
    join(templateDir, "capabilities.json"),
    JSON.stringify({
      push: { modules: ["expo-notifications"], plugins: ["expo-notifications"] },
      scanner: {
        modules: ["expo-camera"],
        plugins: ["expo-camera"],
        ios: { infoPlist: ["NSCameraUsageDescription"] },
        android: { permissions: ["android.permission.CAMERA"] },
      },
    }),
  );
  writeFileSync(
    join(templateDir, "package.json"),
    JSON.stringify({ name: "mobile", expo: { autolinking: { exclude: ["expo-dev-menu"] } } }),
  );
});

afterEach(() => rmSync(repository, { recursive: true, force: true }));

describe("runMobileJob", () => {
  it("writes the Expo config and starts the EAS build of a merge-started app", async () => {
    const result = await runMobileJob(request());

    const appJson = JSON.parse(readFileSync(join(templateDir, "app.json"), "utf8"));
    expect(appJson.expo.plugins).toEqual(["expo-router", "expo-notifications"]);
    expect(appJson.expo.ios.infoPlist).toEqual({});
    expect(appJson.expo.ios.bundleIdentifier).toBe("com.figentra.commerce.shopper");
    expect(appJson.expo.android.blockedPermissions).toEqual([
      "android.permission.CAMERA",
      "com.google.android.gms.permission.AD_ID",
    ]);
    const manifest = JSON.parse(readFileSync(join(templateDir, "package.json"), "utf8"));
    expect(manifest.expo.autolinking.exclude).toEqual(["expo-dev-menu", "expo-camera"]);

    expect(calls).toEqual([
      "pnpm install --ignore-workspace --no-frozen-lockfile --ignore-scripts",
      "git rev-parse HEAD",
      "eas build --profile production --platform all --non-interactive --no-wait --json",
    ]);
    expect(result.record).toEqual({
      target: "production/mobile/shopper",
      sha: SHA,
      reference: "build-ios,build-android",
    });
    expect(result.scope).toBeUndefined();
    expect(result.stores).toEqual(MANAGED);
  });

  it("builds a scope's white-label variant under its own store accounts", async () => {
    const result = await runMobileJob(
      request({
        stores: OWN,
        requirements: openGate(),
        variant: {
          ...VARIANT,
          identity: {
            name: { en: "Acme" },
            ios: { bundleId: "com.acme.shop" },
            android: { package: "com.acme.shop" },
          },
        },
      }),
    );
    expect(result.scope).toBe("scp_01jab3k4m5n6p7q8r9s0t1v2a1");
    expect(result.record.target).toBe(
      "production/mobile/shopper/scope:scp_01jab3k4m5n6p7q8r9s0t1v2a1",
    );
    expect(result.config["name"]).toBe("Acme");
  });

  it("refuses an unknown app, a missing store account, an offered-mode gap and a variant without white-label", async () => {
    expect(await issuePaths(runMobileJob(request({ app: "staff" })))).toEqual(["mobile.staff"]);
    expect(await issuePaths(runMobileJob(request({ stores: MANAGED.slice(0, 1) })))).toEqual([
      "mobile.shopper.stores",
    ]);

    writeRoot({ ...APP, whiteLabel: { modes: ["managed"] } });
    const variant = { scope: "scp_01jab3k4m5n6p7q8r9s0t1v2a1", identity: {} };
    expect(await issuePaths(runMobileJob(request({ stores: OWN, variant })))).toEqual([
      "mobile.shopper.whiteLabel.modes",
      "mobile.shopper.whiteLabel.modes",
    ]);

    const { whiteLabel: _, ...plain } = APP;
    writeRoot(plain);
    expect(await issuePaths(runMobileJob(request({ stores: OWN, variant })))).toEqual([
      "mobile.shopper.whiteLabel",
    ]);
  });

  it("refuses a white-label build whose scope does not hold the app's entitlement", async () => {
    writeRoot({
      ...APP,
      whiteLabel: { ...APP.whiteLabel, entitlement: "storefront.white_label" },
    });
    const variant = { scope: "scp_01jab3k4m5n6p7q8r9s0t1v2a1", identity: {} };
    expect(await issuePaths(runMobileJob(request({ stores: OWN, variant })))).toEqual([
      "mobile.shopper.whiteLabel.entitlement",
    ]);
    const held = { ...VARIANT, entitlements: ["storefront.white_label"] };
    expect(
      (await runMobileJob(request({ stores: OWN, variant: held, requirements: openGate() }))).scope,
    ).toBe("scp_01jab3k4m5n6p7q8r9s0t1v2a1");
  });

  it("checks the template line out, commits the written config and builds that commit", async () => {
    const local = join(repository, "os-mobile");
    mkdirSync(local);
    for (const file of ["app.json", "capabilities.json"])
      writeFileSync(join(local, file), readFileSync(join(templateDir, file)));
    writeFileSync(
      join(local, "package.json"),
      JSON.stringify({ name: "@figentra/os-mobile", version: "3.1.0" }),
    );
    const into = join(repository, ".stackra", "line");
    const dry = dryRunCommand({ head: SHA });

    const { sha: _, ...job } = request({
      templateDir: into,
      line: { scope: "@figentra", local },
      run: dry,
    });
    const result = await runMobileJob(job);

    expect(result.template).toMatchObject({
      package: "@figentra/os-mobile",
      version: "3.1.0",
      from: "local",
      sha: SHA,
    });
    const appJson = JSON.parse(readFileSync(join(into, "app.json"), "utf8"));
    expect(appJson.expo.extra.capabilities).toEqual(["push"]);
    expect(JSON.parse(readFileSync(join(into, "package.json"), "utf8")).expo.autolinking).toEqual({
      exclude: ["expo-camera"],
    });
    expect(dry.calls.map((call) => [call.command, call.args[0]])).toEqual([
      ["git", "init"],
      ["git", "add"],
      ["git", "-c"],
      ["git", "rev-parse"],
      ["pnpm", "install"],
      ["git", "add"],
      ["git", "-c"],
      ["git", "rev-parse"],
      ["git", "rev-parse"],
      ["eas", "build"],
    ]);
    expect(result.record.sha).toBe(SHA);
  });

  it("installs a checkout without node_modules under the product's .npmrc, and leaves an installed one alone", async () => {
    writeFileSync(
      join(repository, ".npmrc"),
      "@figentra:registry=https://npm.stackra.figentra.com/\n",
    );
    await runMobileJob(request());
    expect(readFileSync(join(templateDir, ".npmrc"), "utf8")).toContain("@figentra:registry");
    expect(calls.filter((call) => call.startsWith("pnpm "))).toHaveLength(1);

    calls = [];
    mkdirSync(join(templateDir, "node_modules"));
    await runMobileJob(request());
    expect(calls.some((call) => call.startsWith("pnpm "))).toBe(false);
  });

  it("builds on the environment's mobile channel, falling back to the app's EAS channel", async () => {
    writeFileSync(
      join(repository, "runway.yaml"),
      JSON.stringify({
        version: 3,
        project: "commerce",
        environments: { staging: { mobile: { channel: "staging" } } },
        mobile: { shopper: APP },
      }),
    );
    await runMobileJob(request({ environment: "staging" }));
    expect(calls.at(-1)).toContain("eas build --profile staging");
    const eas = JSON.parse(readFileSync(join(templateDir, "eas.json"), "utf8"));
    expect(eas.build.staging.channel).toBe("staging");

    calls = [];
    await runMobileJob(request());
    expect(calls.at(-1)).toContain("eas build --profile production");
  });

  /** STA-3701: without the Apple team type a merge-started iOS build stops before eas runs; with it eas gets both. */
  it("checks the non-interactive EAS sequence and passes the Apple team variables to eas build", async () => {
    writeRoot({ ...APP, eas: { ...APP.eas, appleTeamType: undefined } });
    const refusal = await runMobileJob(request()).catch((error: unknown) => error);
    expect(refusal).toBeInstanceOf(RunwayInvalidError);
    expect((refusal as RunwayInvalidError).message).toContain("EXPO_APPLE_TEAM_TYPE");
    expect(calls.some((call) => call.startsWith("eas build"))).toBe(false);

    writeRoot(APP);
    const seen: (Readonly<Record<string, string>> | undefined)[] = [];
    await runMobileJob(
      request({
        run: async (command, args, options) => {
          if (command === "eas") seen.push(options.env);
          return run(command, args, options);
        },
      }),
    );
    expect(seen).toEqual([
      { EXPO_APPLE_TEAM_ID: "ABCDE12345", EXPO_APPLE_TEAM_TYPE: "COMPANY_OR_ORGANIZATION" },
    ]);
  });

  it("packs an app:mobile member into the checkout, writes its config there and builds that commit", async () => {
    const member = join(repository, "apps", "field");
    mkdirSync(member, { recursive: true });
    const memberAppJson = JSON.stringify({ expo: { name: "Field", slug: "field", plugins: [] } });
    writeFileSync(join(member, "app.json"), memberAppJson);
    writeFileSync(
      join(member, "package.json"),
      JSON.stringify({ name: "@acme/field", version: "1.2.0" }),
    );
    writeFileSync(
      join(repository, "runway.yaml"),
      JSON.stringify({
        version: 3,
        project: "acme",
        environments: {},
        mobile: {
          field: {
            member: "apps/field",
            identity: {
              ios: { bundleId: "com.acme.field", team: "ABCDE12345" },
              android: { package: "com.acme.field" },
            },
            eas: { channel: "production", appleTeamType: "COMPANY_OR_ORGANIZATION" },
          },
        },
      }),
    );
    const into = join(repository, ".stackra", "mobile-field");
    const cwds: (string | undefined)[] = [];
    // pnpm pack leaves a tarball; tar "unpacks" it by copying the member, as the packed package holds its files.
    const packing: CommandRunner = async (command, args, options) => {
      cwds.push(options.cwd);
      if (command === "pnpm" && args[0] === "pack") {
        writeFileSync(join(String(args[2]), "acme-field-1.2.0.tgz"), "");
        return "acme-field-1.2.0.tgz\n";
      }
      if (command === "tar") {
        cpSync(member, String(args[3]), { recursive: true });
        return "";
      }
      return run(command, args, options);
    };
    const result = await runMobileJob({
      repository,
      app: "field",
      templateDir: into,
      environment: "production",
      stores: [],
      buildOnly: true,
      run: packing,
    });

    expect(result.template).toMatchObject({
      line: "apps/field",
      package: "@acme/field",
      version: "1.2.0",
      from: "member",
    });
    const appJson = JSON.parse(readFileSync(join(into, "app.json"), "utf8"));
    expect(appJson.expo.ios.bundleIdentifier).toBe("com.acme.field");
    expect(appJson.expo.android.package).toBe("com.acme.field");
    expect(appJson.expo.runtimeVersion).toEqual({ policy: "appVersion" });
    // The member's own folder is never written.
    expect(readFileSync(join(member, "app.json"), "utf8")).toBe(memberAppJson);
    expect(
      calls.filter((call) => !call.startsWith("pnpm install")).map((call) => call.split(" ")[0]),
    ).toEqual([
      ...Array.from({ length: 4 }, () => "git"), // the member checkout's commit
      ...Array.from({ length: 3 }, () => "git"), // the written config's commit
      "git", // the EAS driver reads the commit it builds
      "eas",
    ]);
    expect(cwds[0]).toBe(member);
    expect(result.record.sha).toBe(SHA);
  });

  it("refuses a job with neither a commit nor a line", async () => {
    const { sha: _, ...job } = request();
    expect(await issuePaths(runMobileJob(job))).toEqual(["sha"]);
  });
  describe("the Requirements Center gate", () => {
    const APPLE = { id: "apple_org_enrolment", title: "Enrol the organisation with Apple" };
    const PLAY = { id: "play_developer_account", title: "Open a Google Play developer account" };
    /** A gate with a different open item for each store. */
    const splitGate: MobileRequirementsGate = async (query) =>
      query.store === "app_store" ? [APPLE] : [PLAY];

    it("refuses a variant under a scope's own account when no gate is passed, before any command", async () => {
      await expect(runMobileJob(request({ stores: OWN, variant: VARIANT }))).rejects.toThrow(
        RunwayUnresolvedError,
      );
      await expect(runMobileJob(request({ stores: OWN, variant: VARIANT }))).rejects.toThrow(
        /Requirements Center gate/,
      );
      expect(calls).toEqual([]);
    });

    it("refuses while the gate lists open items for app_store, naming each as title (id)", async () => {
      const queries: unknown[] = [];
      const requirements: MobileRequirementsGate = async (query) => {
        queries.push(query);
        return query.store === "app_store" ? [APPLE] : [];
      };
      const refusal = runMobileJob(request({ stores: OWN, variant: VARIANT, requirements }));
      await expect(refusal).rejects.toThrow(RunwayUnresolvedError);
      await expect(
        runMobileJob(request({ stores: OWN, variant: VARIANT, requirements })),
      ).rejects.toThrow(
        /app_store: Enrol the organisation with Apple \(apple_org_enrolment\).*\/requirements.*run the job again/,
      );
      expect(queries.slice(0, 2)).toEqual([
        { scope: "scp_01jab3k4m5n6p7q8r9s0t1v2a1", store: "app_store" },
        { scope: "scp_01jab3k4m5n6p7q8r9s0t1v2a1", store: "google_play" },
      ]);
      expect(calls).toEqual([]);
    });

    it("lists both stores in one refusal when both have open items", async () => {
      const requirements = splitGate;
      const message = await runMobileJob(
        request({ stores: OWN, variant: VARIANT, requirements }),
      ).then(
        () => "",
        (error: Error) => error.message,
      );
      expect(message).toContain(
        "app_store: Enrol the organisation with Apple (apple_org_enrolment)",
      );
      expect(message).toContain(
        "google_play: Open a Google Play developer account (play_developer_account)",
      );
    });

    it("lets the job run when the gate lists nothing", async () => {
      const queries: unknown[] = [];
      const result = await runMobileJob(
        request({ stores: OWN, variant: VARIANT, requirements: openGate(queries) }),
      );
      expect(queries).toEqual([
        { scope: "scp_01jab3k4m5n6p7q8r9s0t1v2a1", store: "app_store" },
        { scope: "scp_01jab3k4m5n6p7q8r9s0t1v2a1", store: "google_play" },
      ]);
      expect(result.scope).toBe("scp_01jab3k4m5n6p7q8r9s0t1v2a1");
      expect(result.stores).toEqual(OWN);
      expect(calls.at(-1)).toBe(
        "eas build --profile production --platform all --non-interactive --no-wait --json",
      );
    });

    it("gates a build-only run under the scope's own account too", async () => {
      const queries: unknown[] = [];
      const requirements: MobileRequirementsGate = async (query) => {
        queries.push(query);
        return [APPLE];
      };
      await expect(
        runMobileJob(request({ stores: OWN, variant: VARIANT, requirements, buildOnly: true })),
      ).rejects.toThrow(/Requirements Center/);
      expect(queries.length).toBeGreaterThan(0);
      // Without a gate at all, a build-only run is refused too.
      await expect(
        runMobileJob(request({ stores: OWN, variant: VARIANT, buildOnly: true })),
      ).rejects.toThrow(/Requirements Center gate/);
    });

    it("never calls the gate for a build without a variant", async () => {
      const queries: unknown[] = [];
      await runMobileJob(request({ stores: OWN, requirements: openGate(queries) }));
      expect(queries).toEqual([]);
    });

    it("never calls the gate for a platform-owned account, which ADR 0545 refuses first", async () => {
      const queries: unknown[] = [];
      const requirements: MobileRequirementsGate = async (query) => {
        queries.push(query);
        return [APPLE];
      };
      await expect(
        runMobileJob(request({ stores: MANAGED, variant: VARIANT, requirements })),
      ).rejects.toThrow(/ADR 0545/);
      expect(queries).toEqual([]);
    });

    it("asks only about the stores held under the scope's own account in a mixed setup", async () => {
      // The product lets members' Android binaries publish under the platform's Play account.
      writeRoot({
        ...APP,
        whiteLabel: {
          ...APP.whiteLabel,
          platform: { appleTeams: ["FGNTRA1234"], playMemberBinaries: true },
        },
      });
      const queries: unknown[] = [];
      await runMobileJob(
        request({
          stores: [OWN[0] as MobileStoreAccount, MANAGED[1] as MobileStoreAccount],
          variant: VARIANT,
          requirements: openGate(queries),
        }),
      );
      expect(queries).toEqual([{ scope: "scp_01jab3k4m5n6p7q8r9s0t1v2a1", store: "app_store" }]);
    });
  });
  describe("ADR 0545 store accounts", () => {
    it("always refuses a variant under the platform's App Store account, pointing at ADR 0545", async () => {
      // A recorded apple-guidelines.json no longer unlocks it.
      mkdirSync(join(repository, "assets/store/shopper"), { recursive: true });
      writeFileSync(
        join(repository, "assets/store/shopper/apple-guidelines.json"),
        JSON.stringify({ "4.2.6": { result: "pass" }, "4.3": { result: "pass" } }),
      );
      const stores = [MANAGED[0] as MobileStoreAccount];
      writeRoot({ ...APP, identity: { ...APP.identity, android: undefined } });
      const message = await refusalOf(runMobileJob(request({ stores, variant: VARIANT })));
      expect(message).toMatch(
        /^ADR 0545 \(\/adr\/0545-white-label-mobile-apps-and-apple-guidelines-4-2-6-and-4-3\)/,
      );
      expect(message).toContain(`platform's App Store account "figentra"`);
      expect(message).toContain("picker app");
      // A build-only run is refused too: the binary would still be made for the platform's account.
      await expect(
        runMobileJob(request({ stores, variant: VARIANT, buildOnly: true })),
      ).rejects.toThrow(RunwayUnresolvedError);
      expect(calls).toEqual([]);
    });

    it("refuses a variant under the platform's Google Play account while playMemberBinaries is off", async () => {
      const stores = [OWN[0] as MobileStoreAccount, MANAGED[1] as MobileStoreAccount];
      // Off by default.
      expect(await refusalOf(runMobileJob(own({ stores })))).toContain(
        "mobile.shopper.whiteLabel.platform.playMemberBinaries is off",
      );
      withPlay(false);
      await expect(runMobileJob(own({ stores }))).rejects.toThrow(/google_play/);
      expect(calls).toEqual([]);
      // The owner's per-product setting lets it through.
      withPlay(true);
      expect((await runMobileJob(own({ stores }))).scope).toBe("scp_01jab3k4m5n6p7q8r9s0t1v2a1");
    });

    it("refuses an own-account build while a Connection is not in the vault, or with no lookup at all", async () => {
      const queries: unknown[] = [];
      const message = await refusalOf(
        runMobileJob(own({ connections: connected({ missing: ["conn_play"], queries }) })),
      );
      expect(message).toContain(
        `google_play: the scope's Connection "conn_play" is not in the vault`,
      );
      expect(message).not.toContain("conn_asc");
      expect(queries).toEqual([
        { scope: "scp_01jab3k4m5n6p7q8r9s0t1v2a1", store: "app_store", connection: "conn_asc" },
        { scope: "scp_01jab3k4m5n6p7q8r9s0t1v2a1", store: "google_play", connection: "conn_play" },
      ]);
      // Fail closed: without the port the job cannot know the Connections exist.
      const { connections: _, ...rest } = own();
      expect(await refusalOf(runMobileJob(rest))).toContain(
        "needs the store connection lookup (pass `connections`)",
      );
      expect(calls).toEqual([]);
    });

    it("refuses an App Store Connection whose team is the platform's, unknown, or cannot be told apart", async () => {
      // One of the product's listed platform teams (case and spaces do not hide it).
      expect(
        await refusalOf(runMobileJob(own({ connections: connected({ team: " fgntra1234 " }) }))),
      ).toContain("belongs to the platform's Apple team FGNTRA1234");
      // The team the product's own app is signed with counts as the platform's too.
      writeRoot({
        ...APP,
        identity: { ...APP.identity, ios: { ...APP.identity.ios, team: "FGNTRA9999" } },
      });
      expect(
        await refusalOf(runMobileJob(own({ connections: connected({ team: "FGNTRA9999" }) }))),
      ).toContain("platform's Apple team FGNTRA9999");
      // A Connection that names no team cannot be checked.
      expect(
        await refusalOf(runMobileJob(own({ connections: connected({ team: null }) }))),
      ).toContain("names no Apple team");
      // With no platform team named anywhere (no listed team, and the app's own identity names none), no team can be
      // told apart: refused, pointing at the setting.
      writeRoot({
        ...APP,
        identity: { ...APP.identity, ios: { bundleId: APP.identity.ios.bundleId } },
        whiteLabel: { modes: ["bring-your-own"] },
      });
      expect(await refusalOf(runMobileJob(own()))).toContain(
        "name the platform's Apple team ids in mobile.shopper.whiteLabel.platform.appleTeams",
      );
      expect(calls).toEqual([]);
    });

    it("refuses an own-account build whose listing does not name the member as seller and copyright holder", async () => {
      expect(await refusalOf(runMobileJob(listing({ seller: "Figentra Ltd" })))).toContain(
        `the store listing must name the member "Acme Trading LLC" as the seller`,
      );
      expect(await refusalOf(runMobileJob(listing({ copyright: "© 2026 Figentra" })))).toContain(
        `the listing's copyright must name the member "Acme Trading LLC"`,
      );
      // Case and spacing differences are not a different seller.
      expect(
        (
          await runMobileJob(
            listing({ seller: " acme  trading llc ", copyright: "© 2026 ACME Trading LLC" }),
          )
        ).scope,
      ).toBe("scp_01jab3k4m5n6p7q8r9s0t1v2a1");
      // Without the member's legal entity there is nothing to compare the listing with.
      const { member: _, ...anonymous } = VARIANT;
      expect(await refusalOf(runMobileJob(own({ variant: anonymous })))).toContain(
        "record the member's legal entity",
      );
    });

    it("refuses an own-account build until every distinctness question has a recorded answer", async () => {
      const { own_content: _, features: __, ...partial } = ANSWERS;
      expect(await refusalOf(runMobileJob(answers({ ...partial, support_url: " " })))).toContain(
        "record the member's answers to own_content, features, support_url",
      );
      // A product's own questions replace the defaults.
      writeRoot({ ...APP, whiteLabel: { ...APP.whiteLabel, distinctness: ["class_schedule"] } });
      expect(await refusalOf(runMobileJob(answers(ANSWERS)))).toContain(
        "record the member's answers to class_schedule",
      );
      expect((await runMobileJob(answers({ class_schedule: "Acme's own timetable" }))).scope).toBe(
        "scp_01jab3k4m5n6p7q8r9s0t1v2a1",
      );
    });

    it("lists every problem in one refusal, before the Requirements Center is asked", async () => {
      const queries: unknown[] = [];
      const message = await refusalOf(
        runMobileJob(
          own({
            connections: connected({ team: "FGNTRA1234", missing: ["conn_play"] }),
            variant: { ...VARIANT, listing: { seller: "Figentra Ltd" } },
            requirements: openGate(queries),
          }),
        ),
      );
      for (const part of [
        "platform's Apple team",
        `"conn_play" is not in the vault`,
        "as the seller",
        "copyright",
        "distinctness",
      ])
        expect(message).toContain(part);
      expect(message).toContain("Requirements Center, /requirements");
      expect(queries).toEqual([]);
    });

    it("builds the product's picker app, a product app without a variant, through the ordinary job", async () => {
      const queries: unknown[] = [];
      const result = await runMobileJob(
        request({ stores: MANAGED, connections: connected({ queries }) }),
      );
      expect(queries).toEqual([]);
      expect(result.scope).toBeUndefined();
      expect(result.record.target).toBe("production/mobile/shopper");
      expect(calls.at(-1)).toBe(
        "eas build --profile production --platform all --non-interactive --no-wait --json",
      );
    });
  });
});

/** Writes the template's package.json with `dependencies`. */
function dependOn(...names: string[]): void {
  writeFileSync(
    join(templateDir, "package.json"),
    JSON.stringify({
      name: "mobile",
      dependencies: Object.fromEntries(names.map((name) => [name, "1.0.0"])),
    }),
  );
}

describe("runMobileJob purpose strings", () => {
  it("refuses a build whose linked module lacks its purpose string, before anything is built", async () => {
    // expo-file-system links the photo library API: Apple's ITMS-90683 refusal at upload (STA-3692).
    dependOn("expo-file-system");
    const before = readFileSync(join(templateDir, "app.json"), "utf8");
    expect(await issuePaths(runMobileJob(request()))).toEqual(["expo.ios.infoPlist"]);
    expect(readFileSync(join(templateDir, "app.json"), "utf8")).toBe(before);
    expect(calls).toEqual([]);
  });

  it("refuses a template on expo alone, which links expo-file-system through expo", async () => {
    dependOn("expo");
    expect(await issuePaths(runMobileJob(request()))).toEqual(["expo.ios.infoPlist"]);
    expect(calls).toEqual([]);
  });

  it("does not ask an Android-only app for an iOS purpose string it will not ship", async () => {
    // No identity.ios: nothing goes to Apple, so expo-file-system's photo library key is not needed.
    writeRoot({ ...APP, identity: { name: APP.identity.name, android: APP.identity.android } });
    dependOn("expo");
    const result = await runMobileJob(
      request({ stores: MANAGED.filter((account) => account.store === "google_play") }),
    );
    expect(result.record.reference).toBe("build-ios,build-android");
  });

  it("refuses a build whose locale file lacks a translation the module needs", async () => {
    dependOn("expo-file-system");
    writeFileSync(
      join(templateDir, "app.json"),
      JSON.stringify({
        expo: {
          name: "Template",
          slug: "template",
          ios: { infoPlist: { NSPhotoLibraryUsageDescription: "Only the picture you pick." } },
          locales: { ar: "./locales/ar.json" },
        },
      }),
    );
    mkdirSync(join(templateDir, "locales"));
    writeFileSync(join(templateDir, "locales", "ar.json"), JSON.stringify({}));
    expect(await issuePaths(runMobileJob(request()))).toEqual(["expo.locales.ar"]);
  });

  it("builds once every linked module's string is there in each language, and ignores a module a flag leaves out", async () => {
    // expo-camera is the scanner flag's module, which the app does not enable: it is left out of autolinking.
    dependOn("expo-file-system", "expo-camera");
    writeFileSync(
      join(templateDir, "app.json"),
      JSON.stringify({
        expo: {
          name: "Template",
          slug: "template",
          ios: { infoPlist: { NSPhotoLibraryUsageDescription: "Only the picture you pick." } },
          locales: { ar: "./locales/ar.json" },
        },
      }),
    );
    mkdirSync(join(templateDir, "locales"));
    writeFileSync(
      join(templateDir, "locales", "ar.json"),
      JSON.stringify({ NSPhotoLibraryUsageDescription: "الصورة التي تختارها فقط." }),
    );
    const result = await runMobileJob(request());
    expect(result.record.reference).toBe("build-ios,build-android");
  });
});
