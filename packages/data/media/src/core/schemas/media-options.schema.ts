/**
 * Stackra file contract:
 * Purpose: `MediaOptions`, the shape of `MediaConfig`: which uploader the client uses, how long a signed upload and a
 *          resumable (tus) upload stay valid,
 *          where the HTTP uploader asks for a signed URL and the tus uploader for a resumable upload, the tus server and
 *          its chunking, the tus hook password slot, the in-region OCR service, the C2PA signing slot and the signers
 *          it trusts, the running environment, and the two timeouts of the client's upload calls (`requestTimeout`,
 *          `uploadTimeout`).
 * Boundary: a shape class; it registers this package's own schema (`MEDIA_CONFIG_SCHEMA`) for itself when the module
 *           loads, so `buildConfig(MediaConfig)` validates with no generated file. Deploy-time values only; the
 *           credentials, the C2PA certificate chain and key and the password tusd's hook calls carry, are `@Secret`
 *           names resolved blind from the secret store (ADR 0173), empty until set (an empty hook password refuses
 *           every hook call). The disk, bucket, region and public base URL are
 *           `FilesystemConfig`'s: media stores on the one `FileSystem` disk per region and environment (ADR 0222
 *           decision 1; ADR 0465, which dropped the `disk` field here). The `memory` scanner (the default, ADR 0266
 *           decision 2) is allowed only in `dev` and `test`: a deployed environment (`STACKRA_ENVIRONMENT` `preview`,
 *           `staging` or `production`, as the one reader `readEnvironment` of @stackra/config settles it) names
 *           `guard_duty` or `clamav` in runway, or boot fails (STA-669).
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decisions 4, 19 and 26); ADR 0305 (rule 34); ADR 0222 (decisions 1 and 2); ADR 0173;
 *                     R3-SO-13; STA-789; ADR 0266 (decision 2); ADR 0296 (amendment 2026-11-26); STA-2844; STA-669.
 */
import "#core/types/media-driver-names.type";

import { Secret, StackraEnvironment } from "@stackra/config";
import type { DriverName } from "@stackra/container";
import { Duration } from "@stackra/contracts";
import { OUTBOUND_DEFAULTS } from "@stackra/transport";
import { Field, registerSchemas, Schema } from "@stackra/validation";

import type { FileScanner } from "#contracts/ports/file-scanner.port";
import { MEDIA_CONFIG_SCHEMA } from "#core/constants/media-config-schema.constant";
import type { Uploader } from "#core/ports/uploader.port";
import type { C2paAlgorithm } from "#core/types/c2pa-algorithm.type";

/**
 * The media settings.
 *
 * @example
 * export class MediaConfig extends BaseMediaConfig {
 *   override scanner: DriverName<FileScanner> = "clamav";
 * }
 */
export class MediaOptions extends Schema {
  /** The C2PA signing certificate chain (PEM, leaf first). Empty until the certificate is issued (certification pending). */
  @Secret("MEDIA_C2PA_SIGNING_CERTIFICATE")
  c2paSigningCertificate = "";

  /** The private key of the C2PA signing certificate (PEM, PKCS#8). Empty until the certificate is issued. */
  @Secret("MEDIA_C2PA_SIGNING_KEY")
  c2paSigningKey = "";

  /**
   * The password tusd's hook calls carry (HTTP basic auth, from the user info of tusd's `-hooks-http` URL). Empty until
   * set; while empty, `TusHookController` refuses every hook call, so no tus upload starts.
   */
  @Secret("MEDIA_TUS_HOOK_SECRET")
  tusHookSecret = "";

  /**
   * The tus server (tusd) a resumable upload goes to, and how the `tus` uploader sends it: `endpoint` is the server's
   * creation URL, `chunkBytes` the most one `PATCH` carries, `retryDelaysMs` the pauses before each retry after a
   * failed request (one entry per retry; progress resets the count).
   */
  // reason: a nested driver option a host override replaces whole; the shipped config schema holds its rules
  @Field(MEDIA_CONFIG_SCHEMA.shape.tus)
  tus: {
    /** The tus server's creation URL (`https://uploads.example.com/files/`, or a same-origin path). */
    endpoint: string;
    /** The most bytes one `PATCH` carries. */
    chunkBytes: number;
    /** The pause before each retry, in milliseconds. */
    retryDelaysMs: number[];
  } = { endpoint: "/files/", chunkBytes: 8_388_608, retryDelaysMs: [0, 1000, 3000, 5000, 10_000] };

  /** The clamd daemon the `clamav` scanner streams to, and the largest file it sends (clamd's `StreamMaxLength`). */
  // reason: a nested driver option a host override replaces whole; the shipped config schema holds its rules
  @Field(MEDIA_CONFIG_SCHEMA.shape.clamav)
  clamav: {
    /** The daemon's host. */
    host: string;
    /** The daemon's TCP port. */
    port: number;
    /** The largest file streamed, in bytes; a larger one is `failed`. */
    maxBytes: number;
  } = { host: "127.0.0.1", port: 3310, maxBytes: 26_214_400 };

  /**
   * The self-hosted PaddleOCR service the `paddle_ocr` text extractor posts to. Runway sets `endpoint` per region to
   * the service in that region, so a scan never leaves it (R3-SO-13). `languages` are the ones the deployed
   * recognition model reads; a hint outside them is refused.
   */
  // reason: a nested driver option a host override replaces whole; the shipped config schema holds its rules
  @Field(MEDIA_CONFIG_SCHEMA.shape.ocr)
  ocr: {
    /** The service's `POST /ocr` URL. */
    endpoint: string;
    /** The BCP 47 languages the deployed model reads. */
    languages: string[];
    /** The largest file sent, in bytes; a larger one is refused. */
    maxBytes: number;
    /**
     * How long one request waits for the service's response, in milliseconds (`outboundFetch`, ADR 0260 amendment
     * 2026-12-09). 60 seconds, above the 10 of an ordinary call: the service reads every page of a scan.
     */
    timeoutMs: number;
  } = {
    endpoint: "http://127.0.0.1:8080/ocr",
    languages: ["ar", "en"],
    maxBytes: 20_971_520,
    timeoutMs: 60_000,
  };

  /**
   * How the `c2pa` content-credentials driver signs and reads: the COSE algorithm of the key, an RFC 3161 time-stamp
   * authority (empty for none), the image types it signs, and our earlier signing certificates it still trusts.
   */
  // reason: a nested driver option a host override replaces whole; the shipped config schema holds its rules
  @Field(MEDIA_CONFIG_SCHEMA.shape.c2pa)
  c2pa: {
    /** The signing algorithm of `c2paSigningKey`. */
    algorithm: C2paAlgorithm;
    /** The time-stamp authority URL; empty signs without a trusted time. */
    timestampUrl: string;
    /** The image media types the driver signs and reads. */
    formats: string[];
    /**
     * Our own earlier signing certificates (PEM, one end-entity certificate each) whose media still read as
     * `trusted` after a rotation, beside the current `c2paSigningCertificate`. Public certificates, never keys; an
     * expired one is not trusted.
     */
    trustedSigners: string[];
  } = {
    algorithm: "es256",
    timestampUrl: "",
    formats: ["image/jpeg", "image/png", "image/webp"],
    trustedSigners: [],
  };

  /** The client's uploader: `http` in an app, `tus` where large files need a resumable upload, `memory` in tests. */
  uploader: DriverName<Uploader> = "memory";

  /** How long a signed upload URL, and the token it was issued with, stay valid; at most seven days. */
  uploadExpiresIn: Duration = Duration.hours(1);

  /**
   * How long a resumable (tus) upload stays valid from its creation, the whole transfer included (pauses, retries and
   * resumes); at most seven days. Once the tus server reports it finished, it stays claimable for at least
   * `uploadExpiresIn` more. Keep the store's `uploads/` lifecycle rule longer than both together.
   */
  resumableUploadExpiresIn: Duration = Duration.days(1);

  /** Where the `http` uploader asks for a signed URL: the `upload.create` endpoint of the media module. */
  uploadEndpoint = "/api/uploads";

  /** Where the `tus` uploader asks for a resumable upload: the `upload.create_resumable` endpoint of the media module. */
  resumableUploadEndpoint = "/api/uploads/create-resumable";

  /**
   * How long a call that carries no file bytes waits for the response headers (`outboundFetch`, ADR 0260 amendment
   * 2026-12-09): the call to the media module's upload endpoint, and the tus server's creation (`POST`) and offset
   * (`HEAD`) calls; 10 seconds. A call that hangs longer ends as an `UploadFailedError` of status 0 whose cause is
   * `request_timed_out`.
   */
  requestTimeout: Duration = OUTBOUND_DEFAULTS.timeout;

  /**
   * How long one request that carries file bytes (the signed `PUT` of the `http` uploader, each tus `PATCH` chunk)
   * waits for its response headers; 5 minutes, the longest a configuration may set. The response arrives only after
   * the body has been sent, so this is the transfer's own time: 5 minutes admits a 100 MB file at about 3 Mbit/s, and
   * a stalled transfer still ends (a tus upload then resumes from the server's offset).
   */
  uploadTimeout: Duration = OUTBOUND_DEFAULTS.maxTimeout;

  /**
   * The malware scanner: `guard_duty` where GuardDuty runs in the region, `clamav` elsewhere, `memory` in `dev` and
   * `test` only (it calls every file but the EICAR test file clean, so a deployed environment refuses it at boot).
   */
  scanner: DriverName<FileScanner> = "memory";

  /**
   * The running environment, read from `STACKRA_ENVIRONMENT` in the runtime only (never a runway or test value: the
   * values layer refuses it, STA-2844). Only `dev` and `test` may keep the `memory` scanner; a deployed one
   * (`isDeployedEnvironment`: `preview`, `staging`, `production`) fails boot until `scanner` names a real one.
   */
  environment: StackraEnvironment = StackraEnvironment.Dev;
}

registerSchemas([[MediaOptions, MEDIA_CONFIG_SCHEMA]]);
