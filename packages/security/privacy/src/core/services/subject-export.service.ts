/**
 * Stackra file contract:
 * Purpose: `SubjectExportService`, the DSAR export: collects one subject's rows across every registered
 *          `PersonalData` declaration, and writes them as a zip (a manifest plus one JSON file per model) to the host
 *          disk behind a signed link that lives `PrivacyConfig.exportTtlHours` (24 by default, 72 at most).
 * Boundary: reads through `PersonalDataStore` (declared fields only) and writes through `FileSystem`; it never signs
 *           anything itself, the disk driver does. The zip goes under `<exportFolder>/<tenant id>/` (`platform` for a
 *           call in no tenant), so a disk policy, a listing or a purge can be held to one tenant, and its name is
 *           random, so neither the path nor the link names the subject (STA-3977 F7). A tenant id that is not a
 *           plain id segment is refused, so it can never climb out of the folder. Every declared model is searched,
 *           empty ones too, and listed in the manifest.
 * Runtime: isomorphic
 * Governing contract: ADR 0189 (decision 1, as amended 2026-12-09); GDPR Art. 15 and 20; PDPL Art. 4; STA-1375;
 *                     STA-3977 (F7).
 */
import { Service } from "@stackra/container";
import { Duration } from "@stackra/contracts";
import { writeZip } from "@stackra/data-transfer";
import type { ZipEntry } from "@stackra/data-transfer";
import type { FileSystem } from "@stackra/filesystem/contracts";

import type { PrivacyConfig } from "#config/privacy.config";
import type { PersonalDataStore } from "#contracts/ports/personal-data-store.port";
import type { SubjectExport } from "#contracts/types/subject-export.type";
import type { SubjectExportSection } from "#contracts/types/subject-export-section.type";
import { personalDataDeclarations } from "#core/functions/personal-data-declarations.function";
import type { SubjectExportLink } from "#core/types/subject-export-link.type";

/** Milliseconds in an hour. */
const HOUR = 3_600_000;

/** The folder segment of a call in no tenant. */
const PLATFORM = "platform";

/** A scope id (the tenant's) as a path segment: a public id (`scp_…`), never a `/`, a `.` or an empty string. */
const SCOPE_SEGMENT = /^[a-z][a-z0-9_]{0,63}$/;

/**
 * Collects and writes DSAR exports.
 *
 * @example
 * const link = await exports.archive(await exports.collect("usr_01…", ctx.now()), ctx.scopeId);
 */
export class SubjectExportService extends Service {
  /** Reads the subject's rows. */
  private readonly store: PersonalDataStore;

  /** The host disk the zip is written to. */
  private readonly files: FileSystem;

  /** The export window and folder. */
  private readonly config: PrivacyConfig;

  /**
   * @param store - reads the subject's rows.
   * @param files - the disk exports are written to.
   * @param config - the export window and folder.
   */
  constructor(store: PersonalDataStore, files: FileSystem, config: PrivacyConfig) {
    super();
    this.store = store;
    this.files = files;
    this.config = config;
  }

  /** Everything the declared models hold about `subject`, as at `at`. */
  async collect(subject: string, at: Date): Promise<SubjectExport> {
    const sections: SubjectExportSection[] = [];
    for (const { kind, model, subject: field, fields } of personalDataDeclarations())
      sections.push({
        kind,
        records: await this.store.find(model, field, subject, Object.keys(fields)),
      });
    return { subject, generatedAt: at.toISOString(), sections };
  }

  /**
   * Writes `data` as a zip under the tenant's folder and returns its signed link, valid for `exportTtlHours` from the
   * export's time.
   *
   * @param data - the collected export.
   * @param scopeId - the id of the scope (tenant) the export was asked in; absent for a platform call.
   * @throws TypeError when `scopeId` is not a plain id segment.
   */
  async archive(data: SubjectExport, scopeId?: string): Promise<SubjectExportLink> {
    if (scopeId !== undefined && !SCOPE_SEGMENT.test(scopeId))
      throw new TypeError(
        `A DSAR export's scope must be a public id, got ${JSON.stringify(scopeId)}`,
      );
    const at = new Date(data.generatedAt);
    const encoder = new TextEncoder();
    const json = (value: unknown): Uint8Array[] => [encoder.encode(JSON.stringify(value, null, 2))];
    const manifest = {
      subject: data.subject,
      generatedAt: data.generatedAt,
      sections: data.sections.map(({ kind, records }) => ({ kind, count: records.length })),
    };
    const entries: ZipEntry[] = [
      { name: "manifest.json", bytes: json(manifest) },
      ...data.sections.map(({ kind, records }) => ({
        name: `data/${kind}.json`,
        bytes: json(records),
      })),
    ];
    const path = `${this.config.exportFolder}/${scopeId ?? PLATFORM}/${globalThis.crypto.randomUUID()}.zip`;
    await this.files.writeStream(path, writeZip(entries, at), {
      contentType: "application/zip",
    });
    const ttl = Duration.hours(this.config.exportTtlHours);
    return {
      path,
      url: await this.files.temporaryUrl(path, ttl),
      expiresAt: new Date(at.getTime() + this.config.exportTtlHours * HOUR).toISOString(),
      records: data.sections.reduce((sum, { records }) => sum + records.length, 0),
    };
  }
}
