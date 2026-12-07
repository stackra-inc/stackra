/**
 * Stackra file contract:
 * Purpose: unit tests of `NOTIFICATIONS_CONFIG_SCHEMA`: `.parse({})` gives the memory driver, a known driver passes and
 *          an unknown one is refused; the pack's mandatory categories default to none (STA-964); the unsubscribe endpoint is
 *          https or empty and the key empty by default (stackra-218); the language source defaults to `identity`, takes
 *          `default_locale` and refuses another (STA-3601).
 * Boundary: test only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0294 (decision 26); ADR 0266 (decision 5); STA-3601.
 */
import { describe, expect, it } from "@stackra/testing";

import { NOTIFICATIONS_CONFIG_SCHEMA } from "#core/constants/notifications-config-schema.constant";

describe("NOTIFICATIONS_CONFIG_SCHEMA", () => {
  it("defaults to the memory driver", () => {
    expect(NOTIFICATIONS_CONFIG_SCHEMA.parse({})).toEqual({
      driver: "memory",
      target: "messages",
      localeDriver: "identity",
      mandatoryCategories: [],
      unsubscribeUrl: "",
      unsubscribeKey: "",
      webPushVapidSubject: "",
    });
  });

  it("accepts the notifications driver", () => {
    expect(NOTIFICATIONS_CONFIG_SCHEMA.parse({ driver: "notifications" })).toEqual({
      driver: "notifications",
      target: "messages",
      localeDriver: "identity",
      mandatoryCategories: [],
      unsubscribeUrl: "",
      unsubscribeKey: "",
      webPushVapidSubject: "",
    });
  });

  it("accepts the delivery target and refuses another", () => {
    expect(NOTIFICATIONS_CONFIG_SCHEMA.parse({ target: "delivery" }).target).toBe("delivery");
    expect(NOTIFICATIONS_CONFIG_SCHEMA.safeParse({ target: "crm" }).success).toBe(false);
  });

  it("reads languages from identity by default, takes default_locale and refuses another", () => {
    expect(NOTIFICATIONS_CONFIG_SCHEMA.parse({}).localeDriver).toBe("identity");
    expect(NOTIFICATIONS_CONFIG_SCHEMA.parse({ localeDriver: "default_locale" }).localeDriver).toBe(
      "default_locale",
    );
    expect(NOTIFICATIONS_CONFIG_SCHEMA.safeParse({ localeDriver: "profile" }).success).toBe(false);
  });

  it("takes the pack's mandatory categories as snake_case codes", () => {
    expect(
      NOTIFICATIONS_CONFIG_SCHEMA.parse({ mandatoryCategories: ["pickup", "emergency_broadcast"] })
        .mandatoryCategories,
    ).toEqual(["pickup", "emergency_broadcast"]);
    expect(NOTIFICATIONS_CONFIG_SCHEMA.safeParse({ mandatoryCategories: ["Pickup"] }).success).toBe(
      false,
    );
  });

  it("takes an https unsubscribe endpoint and refuses plain http", () => {
    expect(
      NOTIFICATIONS_CONFIG_SCHEMA.parse({ unsubscribeUrl: "https://acme.example/unsubscribe" })
        .unsubscribeUrl,
    ).toBe("https://acme.example/unsubscribe");
    expect(
      NOTIFICATIONS_CONFIG_SCHEMA.safeParse({ unsubscribeUrl: "http://acme.example/u" }).success,
    ).toBe(false);
  });

  it("takes a mailto or https VAPID contact and refuses plain http", () => {
    for (const subject of ["mailto:ops@acme.example", "https://acme.example/push", ""])
      expect(
        NOTIFICATIONS_CONFIG_SCHEMA.parse({ webPushVapidSubject: subject }).webPushVapidSubject,
      ).toBe(subject);
    expect(
      NOTIFICATIONS_CONFIG_SCHEMA.safeParse({ webPushVapidSubject: "http://acme.example/push" })
        .success,
    ).toBe(false);
  });

  it("refuses a driver this package does not ship", () => {
    expect(NOTIFICATIONS_CONFIG_SCHEMA.safeParse({ driver: "smtp" }).success).toBe(false);
  });
});
