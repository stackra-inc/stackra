/**
 * Stackra file contract:
 * Purpose: the consumer contract of the `./contracts` entry: the channel ports (the template's `MailTransport`
 *          among them) and the inbound `WhatsAppInbound` port are exported as values, nothing else is, and the types they exchange
 *          resolve (`ContentFreeData` among them, STA-964; `NotificationDeliveryEvent` with its exact keys and statuses,
 *          stackra-207; the `PreferenceStore` port, `MailAttachment` and `MailFeature`, stackra-218; the
 *          `NotificationPreferencesClient` and `PushRegistration` client ports, STA-1983; the `RecipientLocales` port,
 *          STA-3601).
 * Boundary: test only; imports the stand-in barrel through its `#contracts` alias.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0269 (tests import @stackra/testing); ADR 0294 (decision 15).
 */
import { describe, expect, expectTypeOf, it } from "@stackra/testing";

import * as contracts from "#contracts/index";
import type {
  ContentFreeData,
  InAppEntry,
  InAppMessage,
  InboundWhatsApp,
  MailAttachment,
  MailFeature,
  NotificationDeliveryEvent,
  NotificationPreferenceRow,
  OutboundChatMessage,
  OutboundMail,
  OutboundSms,
  PushPermission,
  Suppression,
  SuppressionReason,
} from "#contracts/index";

describe("@stackra/notifications/contracts", () => {
  it("exports exactly its ports and enums", () => {
    expect(Object.keys(contracts).sort()).toEqual([
      "ChatTransport",
      "InAppStore",
      "MailTransport",
      "NotificationChannel",
      "NotificationPreferencesClient",
      "PreferenceStore",
      "PushRegistration",
      "PushTokenStore",
      "PushTransport",
      "RecipientLocales",
      "SendLog",
      "SmsTransport",
      "SuppressionList",
      "TemplateOverrides",
      "TemplateVariant",
      "WhatsAppInbound",
      "WhatsAppTransport",
    ]);
  });

  it("exports the exchanged types", () => {
    expectTypeOf<OutboundMail["subject"]>().toEqualTypeOf<string>();
    expectTypeOf<keyof ContentFreeData>().toEqualTypeOf<"kind" | "link">();
    expectTypeOf<OutboundMail["attachments"]>().toEqualTypeOf<
      readonly MailAttachment[] | undefined
    >();
    expectTypeOf<MailFeature>().toEqualTypeOf<
      "attachments" | "attachmentRefs" | "inline" | "cc" | "bcc" | "replyTo" | "headers"
    >();
    expectTypeOf<OutboundSms["text"]>().toEqualTypeOf<string>();
    expectTypeOf<OutboundChatMessage["channel"]>().toEqualTypeOf<string>();
    expectTypeOf<InAppMessage["kind"]>().toEqualTypeOf<string>();
    expectTypeOf<InAppEntry["readAt"]>().toEqualTypeOf<Date | null>();
    expectTypeOf<InboundWhatsApp["kind"]>().toEqualTypeOf<"text" | "cart" | "reply">();
    expectTypeOf<keyof NotificationDeliveryEvent>().toEqualTypeOf<
      "deliveryId" | "channel" | "provider" | "status" | "at"
    >();
    expectTypeOf<NotificationDeliveryEvent["status"]>().toEqualTypeOf<
      "sent" | "delivered" | "failed" | "revoked" | "bounced" | "complained"
    >();
    expectTypeOf<NotificationPreferenceRow["topic"]>().toEqualTypeOf<string>();
    expectTypeOf<PushPermission>().toEqualTypeOf<"granted" | "denied" | "prompt">();
    expectTypeOf<SuppressionReason>().toEqualTypeOf<"bounced" | "complained" | "manual">();
    expectTypeOf<Suppression["platform"]>().toEqualTypeOf<boolean>();
  });
});
