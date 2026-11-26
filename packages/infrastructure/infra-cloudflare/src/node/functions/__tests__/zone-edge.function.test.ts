/**
 * Stackra file contract:
 * Purpose: unit tests of `zoneEdge`: the template edge on a Free zone gives the TLS settings with HSTS, the Free
 *          Managed Ruleset, a 10-second per-IP limit, the API cache bypass and Bot Fight Mode; on Pro the Cloudflare
 *          Managed Ruleset, the one-minute limit and Super Bot Fight Mode; the defaults give the TLS settings and the
 *          WAF only; `waf: off` deploys no managed ruleset.
 * Boundary: test only; Pulumi under mocks, so no provider or cloud call.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0217 (decisions 2 and 3), ADR 0290 (decision 13), ADR 0325
 *                     (rule 24).
 */
import { beforeEach, describe, expect, it } from "@stackra/testing";

import { rootRunway, TEMPLATE_EDGE } from "#core/__tests__/fixtures/root-runway.fixture";
import { parseEdge } from "#core/functions/parse-edge.function";
import { zoneEdge } from "#node/functions/zone-edge.function";
import {
  declaredAs,
  inputsByName,
  mockPulumi,
  settled,
  type DeclaredResource,
} from "#node/functions/__tests__/fixtures/pulumi-mocks.fixture";

let declared: DeclaredResource[];

beforeEach(async () => {
  declared = await mockPulumi();
});

const template = parseEdge(rootRunway({ edge: TEMPLATE_EDGE }));

/** The declared inputs of each ruleset, keyed by resource name. */
const rulesets = () => inputsByName(declared, "cloudflare:index/ruleset:Ruleset");

describe("zoneEdge", () => {
  it("applies the template edge on a Free zone", async () => {
    await settled(
      zoneEdge({ name: "figentra.com", zoneId: "zone-1", plan: "free", edge: template }),
    );

    expect(inputsByName(declared, "cloudflare:index/zoneSetting:ZoneSetting")).toEqual({
      "figentra.com-min-tls-version": {
        zoneId: "zone-1",
        settingId: "min_tls_version",
        value: "1.2",
      },
      "figentra.com-always-use-https": {
        zoneId: "zone-1",
        settingId: "always_use_https",
        value: "on",
      },
      "figentra.com-security-header": {
        zoneId: "zone-1",
        settingId: "security_header",
        value: {
          strict_transport_security: {
            enabled: true,
            max_age: 31_536_000,
            include_subdomains: false,
            preload: false,
            nosniff: true,
          },
        },
      },
    });
    expect(rulesets()).toEqual({
      "figentra.com-waf": {
        zoneId: "zone-1",
        kind: "zone",
        name: "figentra.com waf",
        phase: "http_request_firewall_managed",
        rules: [
          {
            enabled: true,
            action: "execute",
            actionParameters: { id: "77454fe2d30c4220b5701f6fdfb893ba" },
            expression: "true",
            description: "Cloudflare managed rules for the free plan (ADR 0217 decision 3)",
          },
        ],
      },
      "figentra.com-rate-limit": {
        zoneId: "zone-1",
        kind: "zone",
        name: "figentra.com rate-limit",
        phase: "http_ratelimit",
        rules: [
          {
            enabled: true,
            action: "block",
            expression: "true",
            description:
              "Coarse per-IP limit; per-area limits are the service pipeline's (ADR 0217)",
            ratelimit: {
              characteristics: ["ip.src", "cf.colo.id"],
              period: 10,
              requestsPerPeriod: 100,
              mitigationTimeout: 10,
            },
          },
        ],
      },
      "figentra.com-cache-bypass": {
        zoneId: "zone-1",
        kind: "zone",
        name: "figentra.com cache-bypass",
        phase: "http_request_cache_settings",
        rules: [
          {
            enabled: true,
            action: "set_cache_settings",
            actionParameters: { cache: false },
            expression: '(http.host eq "api.figentra.com")',
            description: "No API response is cached at the edge (ADR 0325 rule 24)",
          },
        ],
      },
    });
    expect(declaredAs(declared, "cloudflare:index/botManagement:BotManagement")[0]?.inputs).toEqual(
      {
        zoneId: "zone-1",
        fightMode: true,
      },
    );
  });

  it("uses the Pro ruleset, window and Super Bot Fight Mode on a Pro zone", async () => {
    await settled(
      zoneEdge({ name: "figentra.com", zoneId: "zone-1", plan: "pro", edge: template }),
    );

    const current = rulesets();
    expect(current["figentra.com-waf"]).toMatchObject({
      rules: [{ actionParameters: { id: "efb7b8c949ac4650a09736fc376e9aee" } }],
    });
    expect(current["figentra.com-rate-limit"]).toMatchObject({
      rules: [{ ratelimit: { period: 60, requestsPerPeriod: 600, mitigationTimeout: 60 } }],
    });
    expect(declaredAs(declared, "cloudflare:index/botManagement:BotManagement")[0]?.inputs).toEqual(
      {
        zoneId: "zone-1",
        sbfmLikelyAutomated: "managed_challenge",
        sbfmDefinitelyAutomated: "managed_challenge",
        sbfmVerifiedBots: "allow",
      },
    );
  });

  it.each(["free", "pro"] as const)(
    "lets the runway's exempt hosts skip the per-IP limit with a plan-legal rule on %s (STA-1919)",
    async (plan) => {
      const edge = parseEdge(
        rootRunway({
          edge: {
            ...TEMPLATE_EDGE,
            rateLimit: {
              perIp: { requests: 600, periodSeconds: 60 },
              exemptHosts: ["npm.stackra.figentra.com"],
            },
          },
        }),
      );
      await settled(zoneEdge({ name: "figentra.com", zoneId: "zone-1", plan, edge }));

      // A Free zone's rate-limiting rule may test only the path and the verified-bot flag: never `http.host`.
      expect(rulesets()["figentra.com-rate-limit"]).toMatchObject({
        phase: "http_ratelimit",
        rules: [{ action: "block", expression: "true" }],
      });
      expect(rulesets()["figentra.com-rate-limit-exempt"]).toEqual({
        zoneId: "zone-1",
        kind: "zone",
        name: "figentra.com rate-limit-exempt",
        phase: "http_request_firewall_custom",
        rules: [
          {
            enabled: true,
            action: "skip",
            actionParameters: { phases: ["http_ratelimit"] },
            expression: 'http.host in {"npm.stackra.figentra.com"}',
            description:
              "Exempt hosts skip the coarse per-IP limit: machine traffic with its own guard (STA-1919)",
          },
        ],
      });
    },
  );

  it("adds no skip rule when no host is exempt or no rate limit is set", async () => {
    await settled(
      zoneEdge({ name: "figentra.com", zoneId: "zone-1", plan: "free", edge: template }),
    );
    await settled(
      zoneEdge({
        name: "acme.example",
        zoneId: "zone-2",
        plan: "free",
        edge: parseEdge(rootRunway({ edge: { rateLimit: { exemptHosts: ["npm.acme.example"] } } })),
      }),
    );
    expect(
      Object.values(rulesets()).filter(
        (ruleset) => ruleset["phase"] === "http_request_firewall_custom",
      ),
    ).toEqual([]);
  });

  it("gives the TLS settings and the WAF only under the defaults, and no WAF when it is off", async () => {
    const defaults = zoneEdge({
      name: "acme.example",
      zoneId: "zone-2",
      plan: "free",
      edge: parseEdge(rootRunway()),
    });
    await settled(defaults);

    expect(defaults.settings).toHaveLength(2);
    expect(Object.keys(rulesets())).toEqual(["acme.example-waf"]);
    expect(defaults.bots).toBeUndefined();

    const off = zoneEdge({
      name: "acme.test",
      zoneId: "zone-3",
      plan: "free",
      edge: parseEdge(rootRunway({ edge: { waf: "off" } })),
    });
    await settled(off);
    expect(off.rulesets).toEqual([]);
  });

  it("adds SSL strict, TLS 1.3, DNSSEC and CAA for the baseline policy, with no bot protection on Free", async () => {
    const edge = zoneEdge({
      name: "figentra.com",
      zoneId: "zone-1",
      plan: "free",
      edge: parseEdge(rootRunway()),
      policy: "baseline",
    });
    await settled(edge);

    const settings = inputsByName(declared, "cloudflare:index/zoneSetting:ZoneSetting");
    expect(
      Object.values(settings).map((setting) => [setting["settingId"], setting["value"]]),
    ).toEqual(
      expect.arrayContaining([
        ["ssl", "strict"],
        ["tls_1_3", "on"],
        ["automatic_https_rewrites", "on"],
        ["always_use_https", "on"],
      ]),
    );
    expect(settings["figentra.com-security-header"]).toBeDefined();
    expect(inputsByName(declared, "cloudflare:index/zoneDnssec:ZoneDnssec")).toEqual({
      "figentra.com-dnssec": { zoneId: "zone-1" },
    });
    expect(
      Object.values(inputsByName(declared, "cloudflare:index/dnsRecord:DnsRecord")).map(
        (record) => (record["data"] as { value: string }).value,
      ),
    ).toEqual(["digicert.com", "letsencrypt.org", "pki.goog", "ssl.com", "sectigo.com"]);
    expect(edge.bots).toBeUndefined();
  });

  it("turns bot protection on for the strict policy on Pro and refuses it on Free", async () => {
    const strict = zoneEdge({
      name: "figentra.com",
      zoneId: "zone-1",
      plan: "pro",
      edge: parseEdge(rootRunway()),
      policy: "strict",
    });
    await settled(strict);
    expect(strict.bots).toBeDefined();

    expect(() =>
      zoneEdge({
        name: "figentra.com",
        zoneId: "zone-1",
        plan: "free",
        edge: parseEdge(rootRunway()),
        policy: "strict",
      }),
    ).toThrow(/Pro plan/);
  });
});
