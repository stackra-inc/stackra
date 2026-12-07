/**
 * Stackra file contract:
 * Purpose: `DnsTxtRecordLine`, one TXT record in `PollCustomHostnameOutput`: what it proves, its name and its value,
 *          for the scope's admin to add at their DNS host (STA-3549).
 * Boundary: a shape class in its own file, the wire form of `DnsTxtRecord`; public DNS values, never a secret. It
 *           registers its schema when the module loads (STA-339 replaces the registration).
 * Runtime: node
 * Governing contract: ADR 0294 (decisions 4, 13 and 26); ADR 0305 (one declaration per file); ADR 0276; STA-3549.
 */
import { Enum } from "@stackra/contracts";
import { registerSchemas, Schema } from "@stackra/validation";
import { z } from "zod";

import { DnsTxtRecordPurpose } from "#core/enums/dns-txt-record-purpose.enum";
import type { DnsTxtRecord } from "#core/types/dns-txt-record.type";

/**
 * One TXT record to add.
 *
 * @example
 * DnsTxtRecordLine.create({ purpose: DnsTxtRecordPurpose.Ownership, name: "_cf-custom-hostname.shop.acme.example", value: "…" });
 */
export class DnsTxtRecordLine extends Schema implements DnsTxtRecord {
  /** What the record proves: the hostname's ownership, or the certificate's domain control. */
  purpose!: DnsTxtRecordPurpose;

  /** The record's full name. */
  name!: string;

  /** The record's value. */
  value!: string;
}

// shortcut: registered here until gen writes the package's #stackra/schemas registration (STA-339).
registerSchemas([
  [
    DnsTxtRecordLine,
    z.object({
      purpose: z.enum(Enum.values(DnsTxtRecordPurpose)),
      name: z.string().min(1),
      value: z.string().min(1),
    }),
  ],
]);
