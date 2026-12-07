/**
 * Stackra file contract:
 * Purpose: `ResourceKind`, the managed kinds a root runway's `resources.<name>` may declare: a Postgres server, a queue,
 *          a topic, a cache, a bucket, the PDF engine and a service principal (the identity one calling service uses
 *          for service-to-service calls: a ZITADEL service account and its key, STA-3586). Kafka, OpenSearch and SES
 *          are reserved names the schema refuses until an ADR builds them (ADR 0493 decision 5, ADR 0227).
 * Boundary: an `Enum.of` value plus the type of the same name.
 * Runtime: isomorphic
 * Governing contract: ADR 0493 (decisions 1 and 5), ADR 0231 (snake_case codes); ADR 0209 (decision 3: service calls);
 *                     STA-3586.
 */
import { Enum } from "@stackra/contracts";

/** One case per kind Runway provisions. */
export const ResourceKind = Enum.of({
  /** RDS or Aurora Postgres behind RDS Proxy. */
  Postgres: "postgres",
  /** An SQS queue. */
  Queue: "queue",
  /** An SNS topic. */
  Topic: "topic",
  /** A Valkey cache. */
  Cache: "cache",
  /** An S3 bucket. */
  Bucket: "bucket",
  /** The PDF engine `@stackra/documents` renders through: one internal Gotenberg per environment. */
  Gotenberg: "gotenberg",
  /**
   * A calling service's identity: a ZITADEL service account whose key file the calling member holds as a secret, and
   * the row every member that `uses` it accepts in `identity.service_principals`. No cloud resource: infra skips it.
   */
  ServicePrincipal: "service_principal",
});

/** One of the codes above. */
export type ResourceKind = Enum.Value<typeof ResourceKind>;
