/**
 * Stackra file contract:
 * Purpose: `ReportContentOutput`, what a member learns after reporting: their report's id and whether it is new.
 * Boundary: a schema class; the case (other reports, the queue state) is never shown to the reporter.
 * Runtime: node
 * Governing contract: ADR 0294 (decisions 2 and 21); STA-3547.
 */
import { registerSchemas, Schema } from "@stackra/validation";
import { z } from "zod";

/**
 * The member's report.
 *
 * @example
 * return ReportContentOutput.create({ reportId: report.id, created });
 */
export class ReportContentOutput extends Schema {
  /** The report's id. */
  reportId!: string;

  /** False when the member had already reported the item. */
  created!: boolean;
}

// shortcut: registered here until gen writes the package's #stackra/schemas registration (STA-339).
registerSchemas([[ReportContentOutput, z.object({ reportId: z.string(), created: z.boolean() })]]);
