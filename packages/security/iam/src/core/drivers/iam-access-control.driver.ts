/**
 * Stackra file contract:
 * Purpose: `IamAccessControlDriver`, the driver of the action pipeline's `AccessControl` port: `require` is the
 *          permission step (the decision point on the call's permission where the call acts) and `authorize` is
 *          `ctx.authorize(record)` (the record's policy method named after the permission's verb, then the
 *          decision point again with the record, so a conditional deny is tested).
 * Boundary: refuses with `ForbiddenError` only, carrying no reason (the explanation is for the audit, never for the
 *           caller). A call with no permission was never registered (`registerActions`) and is refused; an anonymous
 *           caller of a class whose `actors` list `ActorKind.Anonymous` skips the permission and record-policy checks,
 *           and every other step of its call still runs (STA-2025). Fails closed: an unknown scope node, a
 *           record whose policy cannot be resolved (`connectPolicies` not called) or a policy that answers something
 *           other than a `Decision` is an error, never an allowed call. Any deny wins; `Allow` and `Abstain` leave the
 *           permission as the answer. The node is the call's `scope`; only a call without one reads the caller's node
 *           from `ScopeTree`. Every denial is recorded before it is thrown (STA-3958): one on the `iam.denied` counter
 *           labelled by `IamDenialReason`, and an `iam.denied@1` audit entry (the permission, the reason, the scope),
 *           sampled by `AuditConfig.sampling`, through the ports of the optional `container`, each only when bound.
 *           Recording never changes the answer.
 * Runtime: isomorphic
 * Governing contract: ADR 0138 (as amended: permission is the second step, the record policy runs inside `handle`);
 *                     ADR 0132 (as amended by 0294 and 0263); ADR 0208 (decision 3); ADR 0327 (decision 7); ADR 0212
 *                     (decision 1, as amended 9 Dec 2026 by STA-3958: denials are audited).
 */
import { recordAuditEvent } from "@stackra/actions";
import { AccessControl, type CallDescriptor } from "@stackra/actions/contracts";
import { Driver } from "@stackra/container";
import type { Container } from "@stackra/container";
import { ActorKind, actingScopeId, type PublicId, type ScopeRef } from "@stackra/contracts";
import { ForbiddenError } from "@stackra/errors";
import type { RuleFacts } from "@stackra/rules";
import type { ScopeTree } from "@stackra/scope/contracts";

import { IAM_DENIED_AUDIT_EVENT } from "#core/constants/iam-denied-audit-event.constant";
import { Decision } from "#core/enums/decision.enum";
import { IamDenialReason } from "#core/enums/iam-denial-reason.enum";
import { decidePolicy } from "#core/functions/decide-policy.function";
import { isAnonymousCall } from "#core/functions/is-anonymous-call.function";
import { keyCovers } from "#core/functions/key-covers.function";
import { policyRowOf } from "#core/functions/policy-row-of.function";
import type { CheckOptions } from "#core/types/check-options.type";
import type { PolicyDecisionPointService } from "#core/services/policy-decision-point.service";

/**
 * Enforces permissions and record rules for the pipeline.
 *
 * @example
 * await driver.require(call); // throws ForbiddenError when no grant holds call.permission
 * await driver.authorize(call, order); // throws ForbiddenError when OrderPolicy.cancel denies
 */
export class IamAccessControlDriver extends Driver(AccessControl) {
  /** Decides. */
  private readonly pdp: PolicyDecisionPointService;

  /** Turns the caller's scope id into its node when the call carries no `scope`. */
  private readonly tree: ScopeTree;

  /** Where a denial's optional `Metrics`, `AuditTrail`, `Logger` and `AuditConfig` are read from, when bound. */
  private readonly container: Container | undefined;

  /**
   * @param pdp - the decision point.
   * @param tree - the scope tree, for the caller's node when the call carries no `scope`.
   * @param container - where a denial's counter and audit ports are read from, each only when bound (STA-3958); a
   *   test may leave it out, and a denial is then only thrown.
   */
  constructor(pdp: PolicyDecisionPointService, tree: ScopeTree, container?: Container) {
    super();
    this.pdp = pdp;
    this.tree = tree;
    this.container = container;
  }

  /**
   * Resolves when the caller holds the call's permission where the call acts.
   *
   * @throws ForbiddenError when it does not, or when the call's scope node does not exist.
   */
  async require(call: CallDescriptor): Promise<void> {
    if (call.actor.kind === ActorKind.ApiClient) {
      if (!keyCovers(call)) throw await this.denied(call, IamDenialReason.KeyScope);
      const scope = await this.scopeOf(call);
      if (await this.keyDenied(call, scope === undefined ? {} : { scope }))
        throw await this.denied(call, IamDenialReason.DenyRule);
      return;
    }
    if (call.permission === undefined) throw await this.denied(call, IamDenialReason.NoPermission);
    if (isAnonymousCall(call)) return;
    const scope = await this.scopeOf(call);
    if (!(await this.pdp.check(call.actor, call.permission, scope === undefined ? {} : { scope })))
      throw await this.denied(call, IamDenialReason.NoGrant);
  }

  /**
   * Resolves when the record's policy does not deny the call and no deny rule matches the record.
   *
   * @throws ForbiddenError when the policy denies, a deny rule matches, or the call's scope node does not exist.
   * @throws Error when the record's policy is registered but not connected.
   */
  async authorize(call: CallDescriptor, record: object): Promise<void> {
    const { permission } = call;
    if (permission === undefined) throw await this.denied(call, IamDenialReason.NoPermission);
    if (isAnonymousCall(call)) return;
    const viaKey = call.actor.kind === ActorKind.ApiClient;
    if (viaKey && !keyCovers(call)) throw await this.denied(call, IamDenialReason.KeyScope);
    const row = policyRowOf(record);
    if (
      row !== undefined &&
      (await decidePolicy(row, permission, call.actor, record)) === Decision.Deny
    )
      throw await this.denied(call, IamDenialReason.PolicyDeny);
    const scope = await this.scopeOf(call);
    const facts =
      row?.rules === undefined
        ? null
        : { rules: row.rules, facts: { record: record as RuleFacts[string] } };
    const options = scope === undefined ? { record: facts } : { scope, record: facts };
    // an API key's grants are its scopes (checked above); its tenant's deny rules still bind it, against the record
    if (viaKey) {
      if (await this.keyDenied(call, options))
        throw await this.denied(call, IamDenialReason.DenyRule);
      return;
    }
    if (!(await this.pdp.check(call.actor, permission, options)))
      throw await this.denied(call, IamDenialReason.NoGrant);
  }

  /**
   * Records one denial of `call` (the `iam.denied` counter and, sampled, its audit entry) and returns the bare
   * `ForbiddenError` to throw: the reason is for the audit, never for the caller. Recording never throws.
   */
  private async denied(call: CallDescriptor, reason: IamDenialReason): Promise<ForbiddenError> {
    await recordAuditEvent(this.container, {
      event: IAM_DENIED_AUDIT_EVENT,
      source: IamAccessControlDriver,
      outcome: "refused",
      code: "forbidden",
      actor: call.actor,
      area: call.area,
      ...(call.scopeId === undefined ? {} : { scopeId: call.scopeId }),
      fields: {
        callId: call.callId,
        key: call.key,
        kind: call.kind,
        reason,
        ...(call.permission === undefined ? {} : { permission: call.permission }),
        ...(call.scope === undefined ? {} : { scopeId: call.scope.id, scopePath: call.scope.path }),
      },
      labels: { reason },
    }).catch(() => false);
    return ForbiddenError.create();
  }

  /**
   * Whether a deny rule refuses an `api_client` call: the operation's permission or any scope its key had to cover.
   */
  private async keyDenied(call: CallDescriptor, options: CheckOptions): Promise<boolean> {
    const keys = new Set([
      ...(call.permission === undefined ? [] : [call.permission]),
      ...(call.public?.scopes ?? []),
    ]);
    for (const key of keys)
      // oxlint-disable-next-line no-await-in-loop -- reason: the snapshot is read once per key; a call names one or two
      if (await this.pdp.denied(call.actor, key, options)) return true;
    return false;
  }

  /**
   * The node the call acts in: the call's `scope`, else the node of the id the caller's credential carries, read from
   * the tree; `undefined` for a call at the root.
   */
  private async scopeOf(call: CallDescriptor): Promise<ScopeRef | undefined> {
    if (call.scope !== undefined) return call.scope;
    const id = actingScopeId(call.actor);
    if (id === undefined) return undefined;
    const node = await this.tree.node(id as PublicId<"scp">);
    if (node === undefined) throw await this.denied(call, IamDenialReason.UnknownScope);
    return { id: node.id, path: node.path };
  }
}
