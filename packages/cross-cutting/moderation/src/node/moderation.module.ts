/**
 * Stackra file contract:
 * Purpose: `ModerationModule`, the root module of @stackra/moderation: what it shares with a host's modules
 *          (`ModerationService`). A host takes it by listing the package as a dependency and binding a
 *          `ModerationTargets` driver for the kinds it lets members report; gen discovers the actions and the query
 *          and writes the wiring.
 * Boundary: the key is the package key (`moderation`), the namespace of every permission, action, setting and i18n
 *           key. `ContentReports` binds its memory driver until a host binds a durable one (`@Replaces`).
 * Runtime: node
 * Governing contract: ADR 0294 (rule R12, decisions 13 and 16); ADR 0263 (generated wiring); STA-3547.
 */
import { Module } from "@stackra/container";

import { ModerationService } from "#core/services/moderation.service";

/**
 * The root module of @stackra/moderation; its key is the package name without its scope, in snake_case.
 *
 * @example
 * // services/api/package.json
 * { "dependencies": { "@stackra/moderation": "workspace:*" } }
 */
export class ModerationModule extends Module({
  imports: [],
  exports: [ModerationService],
}) {}
