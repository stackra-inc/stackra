/**
 * Stackra file contract:
 * Purpose: `PaymentService`, the payments engine's mechanism over the gateway ports: hosted checkout and pay links,
 *          saved-token charges (refusing a merchant-initiated charge without the customer's agreement), terminal
 *          sessions with a tip prompt, capture, void and refund, and the `unknown` state: a call whose answer is
 *          lost marks the payment `unknown`, nothing may act on it until `reconcile` looks it up at the provider or
 *          a manager `resolve`s it with a reason. On a `connected-account` connection only, a payment above the
 *          pre-verification cap and a payout while payouts are held are refused; the account's enabled payment
 *          methods are read from the provider. A `restricted` tender or a PIN step on a request asks the provider
 *          for the matching capability (the restricted-tender flow itself is `RestrictedTenderService`), and so does
 *          a SoftPos session (tap to pay; the phone collects it through the `SoftPos` port). An agent's payment is
 *          taken only within what the shopper confirmed in their own wallet (`agentCheckout`): an agent never pays
 *          alone. A saved token can be pre-authorised (`preAuthorize`, a tab or a deposit), an authorised hold raised
 *          (`increment`), then captured in part or in full (`capture`) or released (`void`). A terminal cancel names
 *          the session's `providerRef` so a cloud terminal API cancels that checkout only. A payment that moves to
 *          `unknown` writes a warn log (`payments.payment.unknown`, with the reference, provider, connection and
 *          operation) and adds one to the `payment.unknown` counter (labelled by provider only); a manual `resolve`
 *          writes one audit entry (ADR 0212) with the reference, the state it left and was given, the reason and who.
 * Boundary: generic over `PaymentGateways` (which provider serves a call is the Connection's and the Market's data),
 *           `PaymentRecords` (where state lives) and `ConnectedAccountLimits` (the cap and the hold, from the OS
 *           verification record) and `AgentCommerceProtocols` (the protocols' proof of a wallet confirmation). It never
 *           names a provider, a protocol, a Market, a fee or a limit; caps,
 *           approvals and who may resolve by hand are rules and permissions in the calling product. One payment per
 *           merchant reference: a retried charge or terminal session with a used reference returns the record.
 *           `Logger`, `Metrics` and `AuditTrail` are read from the optional `Container` at call time, each only when
 *           the host binds it, so a container that binds none skips that signal and still boots. No
 *           card, token, body or customer detail reaches a log field, a counter label or an audit entry. Every stored
 *           status change is counted and audited as `payment.status_changed` (STA-3958), fail closed except on a provider
 *           call's error path, so a money change never commits without its evidence.
 * Runtime: isomorphic
 * Governing contract: ADR 0357 (decisions 1, 2, 5 and 6); ADR 0356 (decision 2); ADR 0294 (decisions 15 to 17);
 *                     R4-6 (the cap and the hold apply to connected accounts only); R4-4 (methods from the account);
 *                     ADR 0445 (restricted tenders and the PIN step); ADR 0446 (agent payments and SoftPos);
 *                     STA-1024 (pre-authorisation and incremental authorisation); ADR 0212 (decision 1: the manual
 *                     resolution is audited); ADR 0184 (the unknown signal); STA-3964; ADR 0212 (amendment 9 Dec
 *                     2026: every status change is audited), STA-3958.
 */
import { recordAuditEvent } from "@stackra/actions";
import { AuditTrail } from "@stackra/actions/contracts";
import { Service } from "@stackra/container";
import type { AnyClass, Container } from "@stackra/container";
import { ActorKind, ApiArea, Logger, Metrics } from "@stackra/contracts";
import type { Actor, Clock } from "@stackra/contracts";
import { NotFoundError } from "@stackra/errors";
import { Money } from "@stackra/money";

import { ChargeInitiator } from "#contracts/enums/charge-initiator.enum";
import { ConnectionMode } from "#contracts/enums/connection-mode.enum";
import { PaymentCapability } from "#contracts/enums/payment-capability.enum";
import { PaymentStatus } from "#contracts/enums/payment-status.enum";
import { TenderKind } from "#contracts/enums/tender-kind.enum";
import { TransferStatus } from "#contracts/enums/transfer-status.enum";
import type { AgentCommerceProtocols } from "#contracts/ports/agent-commerce-protocols.port";
import type { ConnectedAccountLimits } from "#contracts/ports/connected-account-limits.port";
import type { PaymentGateways } from "#contracts/ports/payment-gateways.port";
import type { PaymentRecords } from "#contracts/ports/payment-records.port";
import type { AgentCheckoutRequest } from "#contracts/types/agent-checkout-request.type";
import type { PaymentCapabilityGateways } from "#contracts/types/payment-capability-gateways.type";
import type { CheckoutRequest } from "#contracts/types/checkout-request.type";
import type { CheckoutSession } from "#contracts/types/checkout-session.type";
import type { IncrementRequest } from "#contracts/types/increment-request.type";
import type { PayLink } from "#contracts/types/pay-link.type";
import type { PaymentGateway } from "#contracts/types/payment-gateway.type";
import type { PaymentRecord } from "#contracts/types/payment-record.type";
import type { PaymentTarget } from "#contracts/types/payment-target.type";
import type { PayoutRequest } from "#contracts/types/payout-request.type";
import type { ProviderPayment } from "#contracts/types/provider-payment.type";
import type { TerminalRequest } from "#contracts/types/terminal-request.type";
import type { TerminalSession } from "#contracts/types/terminal-session.type";
import type { TokenCharge } from "#contracts/types/token-charge.type";
import type { TransferResult } from "#contracts/types/transfer-result.type";
import { PAYMENT_RESOLVE_AUDIT_KEY } from "#core/constants/payment-resolve-audit-key.constant";
import { PAYMENT_STATUS_CHANGED } from "#core/constants/payment-status-changed-audit-event.constant";
import { PAYMENT_UNKNOWN_EVENT } from "#core/constants/payment-unknown-event.constant";
import { PAYMENT_UNKNOWN_METRIC } from "#core/constants/payment-unknown-metric.constant";
import { AgentConfirmationRefusedError } from "#core/errors/agent-confirmation-refused.error";
import { CapabilityUnsupportedError } from "#core/errors/capability-unsupported.error";
import { InvalidPaymentTransitionError } from "#core/errors/invalid-payment-transition.error";
import { MerchantInitiatedNotAllowedError } from "#core/errors/merchant-initiated-not-allowed.error";
import { PaymentUnknownError } from "#core/errors/payment-unknown.error";
import { PayoutHeldError } from "#core/errors/payout-held.error";
import { PreVerificationCapExceededError } from "#core/errors/pre-verification-cap-exceeded.error";
import { ResolutionReasonRequiredError } from "#core/errors/resolution-reason-required.error";
import { assertApplicationFee } from "#core/functions/assert-application-fee.function";
import { hasPaymentCapability } from "#core/functions/has-payment-capability.function";
import { isLostAnswer } from "#core/functions/is-lost-answer.function";
import { modeOf } from "#core/functions/mode-of.function";
import { totalOf } from "#core/functions/total-of.function";

/** States a manager may settle an `unknown` payment to. */
const RESOLVABLE: ReadonlySet<PaymentStatus> = new Set([
  PaymentStatus.Authorized,
  PaymentStatus.Captured,
  PaymentStatus.Failed,
  PaymentStatus.Voided,
]);

/** States after which a new checkout or terminal session may reuse the reference. */
const REOPENABLE: readonly PaymentStatus[] = [PaymentStatus.Failed, PaymentStatus.Voided];

/** The audit actor of a resolution whose caller passed no typed actor: the platform, with `by` in the fields. */
const RESOLVER_FALLBACK: Actor = { kind: ActorKind.System, id: "sys_payments" };

/**
 * The engine's public service. Inject it by class.
 *
 * @example
 * const session = await payments.checkout(market, { reference, amount, description, returnUrl, cancelUrl });
 * // later, from the return page or a webhook
 * const record = await payments.reconcile(reference);
 */
export class PaymentService extends Service {
  /** Which gateway serves a call. */
  private readonly gateways: PaymentGateways;

  /** The engine's payment state. */
  private readonly records: PaymentRecords;

  /** The time a record changes. */
  private readonly clock: Clock;

  /** The cap and the payout hold of a connected account. */
  private readonly limits: ConnectedAccountLimits;

  /** The agent protocols' wallet confirmations; none bound means no agent payment is taken. */
  private readonly agents: AgentCommerceProtocols | undefined;

  /**
   * Where the optional `Logger`, `Metrics` and `AuditTrail` are read from, when bound: none bound means no log line,
   * no counter and no audit entry. Read at call time, never injected as ports: an injected port nobody binds would
   * fail the host's boot.
   */
  private readonly container: Container | undefined;

  /**
   * @param gateways - the `connection` driver in a host; a fake in tests.
   * @param records - the host's durable store; the memory driver in tests.
   * @param clock - the container's clock.
   * @param limits - the host's verification-backed limits; a fake in tests.
   * @param agents - the host's protocol connectors; gen's wiring always passes it, a test may leave it out.
   * @param container - the container the `unknown` warning's `Logger`, the counter's `Metrics` and a manual
   *   resolution's `AuditTrail` are read from, each only when bound (STA-3964); a test may leave it out.
   */
  constructor(
    gateways: PaymentGateways,
    records: PaymentRecords,
    clock: Clock,
    limits: ConnectedAccountLimits,
    agents?: AgentCommerceProtocols,
    container?: Container,
  ) {
    super();
    this.gateways = gateways;
    this.records = records;
    this.clock = clock;
    this.limits = limits;
    this.agents = agents;
    this.container = container;
  }

  /**
   * Opens a hosted checkout for `request` with a provider of `market`. A reference whose checkout is still open and
   * unexpired gets the same session back; one that failed or was voided gets a new one.
   *
   * @throws PaymentUnknownError when the reference's last answer was lost (and when this one is).
   * @throws InvalidPaymentTransitionError when the reference is already paid, held or in use otherwise.
   * @throws NoPaymentProviderError when no provider of the Market serves the request's needs.
   * @throws PreVerificationCapExceededError when an unverified connected account would take more than its cap.
   */
  async checkout(market: string, request: CheckoutRequest): Promise<CheckoutSession> {
    assertApplicationFee(
      request.reference,
      request.amount,
      request.applicationFee,
      request.platform !== undefined,
    );
    const existing = await this.records.find(request.reference);
    if (existing !== null) {
      const open = await this.stillOpen(existing);
      if (open !== undefined) return open;
    }
    const gateway = await this.gateways.forMarket(market, [
      PaymentCapability.Checkout,
      ...(request.captureLater === true ? [PaymentCapability.Capture] : []),
      ...(request.platform === undefined ? [] : [PaymentCapability.Platform]),
      ...(request.tender === TenderKind.Restricted ? [PaymentCapability.RestrictedTender] : []),
    ]);
    await this.withinCap(gateway, request.reference, totalOf(request));
    const record = await this.save(
      this.fresh(gateway, request.reference, request.amount, request.tip),
    );
    const session = await this.guard(record, "checkout", () => gateway.checkout(request), true);
    await this.save({ ...record, providerRef: session.providerRef, session }, record.status);
    return session;
  }

  /**
   * A pay link: a checkout that expires at `request.expiresAt`, sent to the customer by the product. Sending it again
   * before it expires returns the same link.
   *
   * @throws InvalidPaymentTransitionError when the reference is already paid.
   */
  async payLink(
    market: string,
    request: CheckoutRequest & { readonly expiresAt: Date },
  ): Promise<PayLink> {
    const session = await this.checkout(market, request);
    return {
      reference: request.reference,
      url: session.url,
      expiresAt: session.expiresAt ?? request.expiresAt,
    };
  }

  /**
   * Charges a saved token on the connection that made it. A merchant-initiated charge needs the token's flag. A
   * reference already charged returns its record, so a retry never charges twice.
   *
   * @throws MerchantInitiatedNotAllowedError when the merchant starts a charge the customer did not agree to.
   * @throws PaymentUnknownError when the reference's last answer was lost (and when this one is).
   * @throws PreVerificationCapExceededError when an unverified connected account would take more than its cap.
   */
  async charge(request: TokenCharge): Promise<PaymentRecord> {
    assertApplicationFee(request.reference, request.amount, request.applicationFee);
    return this.onToken(request, PaymentCapability.Tokens, "charge", (tokens) =>
      tokens.charge(request),
    );
  }

  /**
   * Holds `request.amount` on a saved token without taking it (a tab on a card, a deposit): the record is
   * `authorized` once the issuer approves, then `increment`, `capture` (in part or in full) or `void` (release) it.
   * Same rules as `charge`: the merchant-initiated flag, one payment per reference, the connected-account cap.
   *
   * @throws MerchantInitiatedNotAllowedError when the merchant starts a hold the customer did not agree to.
   * @throws CapabilityUnsupportedError when the token's provider cannot pre-authorise.
   * @throws PaymentUnknownError when the reference's last answer was lost (and when this one is).
   * @throws PreVerificationCapExceededError when an unverified connected account would hold more than its cap.
   */
  async preAuthorize(request: TokenCharge): Promise<PaymentRecord> {
    return this.onToken(request, PaymentCapability.PreAuth, "pre_authorize", (holds) =>
      holds.authorize(request),
    );
  }

  /**
   * Raises the hold of an authorised payment by `amount` under `incrementReference` (its idempotency key at the
   * provider), as a tab grows. The record's amount becomes what the provider now holds, so a retried increment the
   * provider already applied is not counted twice.
   *
   * @throws InvalidPaymentTransitionError when the payment is not authorised or `amount` is not positive.
   * @throws CapabilityUnsupportedError when its provider cannot raise a hold.
   * @throws PaymentUnknownError when its last answer was lost (and when this one is).
   * @throws PreVerificationCapExceededError when an unverified connected account would hold more than its cap.
   */
  async increment(
    reference: string,
    amount: Money,
    incrementReference: string,
  ): Promise<PaymentRecord> {
    const record = await this.load(reference);
    this.assert(record, "increment", [PaymentStatus.Authorized]);
    if (amount.minor <= 0 || amount.currency !== record.amount.currency)
      throw InvalidPaymentTransitionError.create({
        reference,
        status: record.status,
        operation: "increment",
      });
    const gateway = await this.gateways.byConnection(record.provider, record.connectionId);
    const raiser = this.capable(gateway, PaymentCapability.IncrementalAuth);
    await this.withinCap(gateway, reference, totalOf(record).plus(amount));
    const request: IncrementRequest = {
      payment: this.targetOf(record),
      amount,
      reference: incrementReference,
    };
    const result = await this.guard(record, "increment", () => raiser.increment(request), false);
    return this.save(
      {
        ...record,
        providerRef: result.providerRef,
        status: result.status,
        amount: record.tip === undefined ? result.amount : result.amount.minus(record.tip),
      },
      record.status,
    );
  }

  /**
   * Takes an agent's payment for a cart the shopper confirmed in their own wallet: the protocol's proof must verify,
   * name this reference, be unexpired and cover the amount in its currency. The wallet's token is then charged as a
   * customer-initiated charge on the connection that made it, and the record keeps the protocol and agent. A retry
   * with the same reference returns the record, so the cart is never paid twice.
   *
   * @throws AgentConfirmationRefusedError when there is no such confirmation (`missing`), it is for another cart
   *         (`reference`), it has expired (`expired`) or it does not cover the amount (`amount`).
   * @throws PaymentUnknownError when the reference's last answer was lost (and when this one is).
   * @throws PreVerificationCapExceededError when an unverified connected account would take more than its cap.
   */
  async agentCheckout(request: AgentCheckoutRequest): Promise<PaymentRecord> {
    const confirmation = (await this.agents?.confirmation(request.protocol, request.proof)) ?? null;
    if (confirmation === null) throw this.agentRefusal(request, "missing");
    if (confirmation.reference !== request.reference) throw this.agentRefusal(request, "reference");
    if (this.clock.now() >= confirmation.expiresAt) throw this.agentRefusal(request, "expired");
    if (
      request.amount.currency !== confirmation.amount.currency ||
      request.amount.minor > confirmation.amount.minor
    )
      throw this.agentRefusal(request, "amount");
    const record = await this.charge({
      reference: request.reference,
      method: confirmation.method,
      amount: request.amount,
      initiator: ChargeInitiator.Customer,
      ...(request.description === undefined ? {} : { description: request.description }),
    });
    if (record.agent !== undefined) return record;
    return this.save(
      {
        ...record,
        agent: { protocol: confirmation.protocol, agent: confirmation.agent },
      },
      record.status,
    );
  }

  /**
   * Presents `request.amount` on a terminal of a provider of `market`, with a tip prompt when given, a PIN step,
   * a restricted tender and a SoftPos (tap to pay) session when the request asks (the provider must have the matching
   * capability).
   *
   * @throws PaymentUnknownError when the reference's last answer was lost (and when this one is).
   * @throws InvalidPaymentTransitionError when the reference is in use.
   * @throws PreVerificationCapExceededError when an unverified connected account would take more than its cap.
   * @throws TerminalConnectionRequiredError when the request names no Connection and more than one serves.
   */
  async startTerminal(market: string, request: TerminalRequest): Promise<TerminalSession> {
    const existing = await this.records.find(request.reference);
    if (existing !== null) this.assert(existing, "start_terminal", REOPENABLE);
    const gateway = await this.gateways.forMarket(
      market,
      [
        PaymentCapability.Terminal,
        ...(request.tipPrompt === undefined ? [] : [PaymentCapability.TerminalTips]),
        ...(request.captureLater === true ? [PaymentCapability.Capture] : []),
        ...(request.tender === TenderKind.Restricted ? [PaymentCapability.RestrictedTender] : []),
        ...(request.pinEntry === true ? [PaymentCapability.TerminalPin] : []),
        ...(request.softPos === true ? [PaymentCapability.SoftPos] : []),
      ],
      request.connectionId,
    );
    const terminal = this.capable(gateway, PaymentCapability.Terminal);
    await this.withinCap(gateway, request.reference, request.amount);
    const record = await this.save({
      ...this.fresh(gateway, request.reference, request.amount),
      terminalId: request.terminalId,
    });
    const session = await this.guard(
      record,
      "start_terminal",
      () => terminal.startTerminal(request),
      true,
    );
    await this.save(
      { ...record, providerRef: session.providerRef, status: session.status },
      record.status,
    );
    return session;
  }

  /**
   * Clears the terminal of a pending terminal payment, then reads where the payment ended up (the customer may have
   * paid in the meantime).
   */
  async cancelTerminal(reference: string): Promise<PaymentRecord> {
    const record = await this.load(reference);
    this.assert(record, "cancel_terminal", [PaymentStatus.Pending]);
    if (record.terminalId === undefined)
      throw InvalidPaymentTransitionError.create({
        reference,
        status: record.status,
        operation: "cancel_terminal",
      });
    const { terminalId, providerRef } = record;
    const gateway = await this.gateways.byConnection(record.provider, record.connectionId);
    const terminal = this.capable(gateway, PaymentCapability.Terminal);
    await this.guard(
      record,
      "cancel_terminal",
      () => terminal.cancelTerminal(terminalId, providerRef),
      false,
    );
    return this.reconcile(reference);
  }

  /**
   * Looks the payment up at its provider and records what the provider says: the only way out of `unknown` other than
   * a manual resolution. A payment the provider holds nothing for is `failed` when it was `unknown`.
   *
   * @throws NotFoundError when the reference has no record.
   */
  async reconcile(reference: string): Promise<PaymentRecord> {
    const record = await this.load(reference);
    const gateway = await this.gateways.byConnection(record.provider, record.connectionId);
    const found = await gateway.lookup(this.targetOf(record));
    if (found === null)
      return record.status === PaymentStatus.Unknown
        ? this.save({ ...record, status: PaymentStatus.Failed }, record.status)
        : record;
    return this.save(
      {
        ...record,
        providerRef: found.providerRef,
        status: found.status,
        ...(found.tip === undefined ? {} : { tip: found.tip }),
        ...(found.method === undefined ? {} : { method: found.method }),
      },
      record.status,
    );
  }

  /**
   * Captures an authorised payment, in full unless `amount` says less (a pre-authorised tab captures what was spent),
   * with the platform's direct-charge `applicationFee` taken from what is captured when one is given.
   *
   * @throws PaymentUnknownError when its last answer was lost (and when this one is).
   * @throws CapabilityUnsupportedError when its provider takes payment at once.
   * @throws ApplicationFeeInvalidError when the fee is in another currency, negative or above what is captured.
   */
  async capture(reference: string, amount?: Money, applicationFee?: Money): Promise<PaymentRecord> {
    const record = await this.load(reference);
    this.assert(record, "capture", [PaymentStatus.Authorized]);
    const taken = amount ?? totalOf(record);
    assertApplicationFee(reference, taken, applicationFee);
    const gateway = await this.gateways.byConnection(record.provider, record.connectionId);
    const capturer = this.capable(gateway, PaymentCapability.Capture);
    const result = await this.guard(
      record,
      "capture",
      () =>
        capturer.capture({
          payment: this.targetOf(record),
          amount: taken,
          reference: `capture:${reference}`,
          ...(applicationFee === undefined ? {} : { applicationFee }),
        }),
      false,
    );
    return this.save(
      { ...record, providerRef: result.providerRef, status: result.status },
      record.status,
    );
  }

  /**
   * Releases an authorised payment (a pre-authorisation nobody spent), or closes a checkout nobody has paid.
   *
   * @throws PaymentUnknownError when its last answer was lost (and when this one is).
   */
  async void(reference: string): Promise<PaymentRecord> {
    const record = await this.load(reference);
    this.assert(record, "void", [PaymentStatus.Pending, PaymentStatus.Authorized]);
    const gateway = await this.gateways.byConnection(record.provider, record.connectionId);
    const voider = this.capable(gateway, PaymentCapability.Capture);
    const result = await this.guard(
      record,
      "void",
      () => voider.void(this.targetOf(record)),
      false,
    );
    return this.save(
      { ...record, providerRef: result.providerRef, status: result.status },
      record.status,
    );
  }

  /**
   * Refunds `amount` of a captured payment under `refundReference` (its idempotency key).
   *
   * @throws InvalidPaymentTransitionError when the payment is not captured or `amount` exceeds what is left.
   * @throws PaymentUnknownError when its last answer was lost (and when this one is).
   */
  async refund(
    reference: string,
    amount: Money,
    refundReference: string,
    reason?: string,
  ): Promise<TransferResult> {
    const record = await this.load(reference);
    this.assert(record, "refund", [PaymentStatus.Captured, PaymentStatus.PartiallyRefunded]);
    const total = totalOf(record);
    const refunded = record.refunded.plus(amount);
    if (amount.minor <= 0 || refunded.minor > total.minor)
      throw InvalidPaymentTransitionError.create({
        reference,
        status: record.status,
        operation: "refund",
      });
    const gateway = await this.gateways.byConnection(record.provider, record.connectionId);
    const result = await this.guard(
      record,
      "refund",
      () =>
        gateway.refund({
          payment: this.targetOf(record),
          amount,
          reference: refundReference,
          ...(reason === undefined ? {} : { reason }),
        }),
      false,
    );
    if (result.status !== TransferStatus.Failed)
      await this.save(
        {
          ...record,
          refunded,
          status:
            refunded.minor >= total.minor
              ? PaymentStatus.Refunded
              : PaymentStatus.PartiallyRefunded,
        },
        record.status,
      );
    return result;
  }

  /**
   * Pays `request.amount` out of the funds of connection `connectionId` of `provider`. A `connected-account`
   * connection whose payouts are held is refused; no other mode is ever held.
   *
   * @throws PayoutHeldError when the connected account's payouts are held.
   * @throws CapabilityUnsupportedError when the provider has no payouts.
   */
  async payout(
    provider: string,
    connectionId: string,
    request: PayoutRequest,
  ): Promise<TransferResult> {
    const gateway = await this.gateways.byConnection(provider, connectionId);
    const payouts = this.capable(gateway, PaymentCapability.Payouts);
    if (
      modeOf(gateway) === ConnectionMode.ConnectedAccount &&
      (await this.limits.payoutHeld(gateway.id))
    )
      throw PayoutHeldError.create({ reference: request.reference });
    return payouts.payout(request);
  }

  /**
   * The payment methods the account that serves `market` has enabled (wallets, pay-later, bank methods), read from
   * the provider.
   *
   * @returns null when the provider does not report them: its hosted page shows what it has.
   * @throws NoPaymentProviderError when no provider of the Market takes checkouts.
   */
  async paymentMethods(market: string): Promise<readonly string[] | null> {
    const gateway = await this.gateways.forMarket(market, [PaymentCapability.Checkout]);
    return hasPaymentCapability(gateway, PaymentCapability.Methods)
      ? gateway.paymentMethods()
      : null;
  }

  /**
   * Settles an `unknown` payment by hand, recording who and why on the record and in one audit entry (ADR 0212). Who
   * may call it is the product's permission; pass the call's typed `actor` so the audit entry names it.
   *
   * @throws InvalidPaymentTransitionError when the payment is not `unknown`, or `status` is not a settled state.
   * @throws ResolutionReasonRequiredError when `reason` is blank.
   */
  async resolve(
    reference: string,
    status: PaymentStatus,
    resolution: { readonly by: string; readonly reason: string; readonly actor?: Actor },
  ): Promise<PaymentRecord> {
    const record = await this.load(reference);
    if (record.status !== PaymentStatus.Unknown || !RESOLVABLE.has(status))
      throw InvalidPaymentTransitionError.create({
        reference,
        status: record.status,
        operation: "resolve",
      });
    const reason = resolution.reason.trim();
    if (reason === "") throw ResolutionReasonRequiredError.create({ reference });
    const resolved = await this.save(
      {
        ...record,
        status,
        resolution: { by: resolution.by, reason, at: this.clock.now() },
      },
      record.status,
    );
    await this.auditResolution(record, resolved, resolution.actor);
    return resolved;
  }

  /**
   * The open session of `record` when it may be handed out again, or undefined when a new one may be opened.
   *
   * @throws PaymentUnknownError / InvalidPaymentTransitionError when the reference may not take a new checkout.
   */
  private async stillOpen(record: PaymentRecord): Promise<CheckoutSession | undefined> {
    if (REOPENABLE.includes(record.status)) return undefined;
    this.assert(record, "checkout", [PaymentStatus.Pending]);
    if (record.session === undefined)
      throw InvalidPaymentTransitionError.create({
        reference: record.reference,
        status: record.status,
        operation: "checkout",
      });
    const now = this.clock.now();
    const current = await this.reconcile(record.reference);
    if (REOPENABLE.includes(current.status)) return undefined;
    if (current.status !== PaymentStatus.Pending)
      throw InvalidPaymentTransitionError.create({
        reference: record.reference,
        status: current.status,
        operation: "checkout",
      });
    const expiresAt = record.session.expiresAt;
    return expiresAt === undefined || expiresAt > now ? record.session : undefined;
  }

  /**
   * Refuses an operation on a payment that is `unknown` or not in `allowed`.
   *
   * @throws PaymentUnknownError when the payment is `unknown`: look it up first.
   * @throws InvalidPaymentTransitionError when its state does not allow `operation`.
   */
  private assert(
    record: PaymentRecord,
    operation: string,
    allowed: readonly PaymentStatus[],
  ): void {
    if (record.status === PaymentStatus.Unknown)
      throw PaymentUnknownError.create({ reference: record.reference });
    if (!allowed.includes(record.status))
      throw InvalidPaymentTransitionError.create({
        reference: record.reference,
        status: record.status,
        operation,
      });
  }

  /**
   * A payment on a saved token through the port of `capability` (a charge or a hold). A merchant-initiated one needs
   * the token's flag; a reference already used returns its record, so a retry never charges or holds twice.
   *
   * @throws MerchantInitiatedNotAllowedError when the merchant starts it without the customer's agreement.
   * @throws PaymentUnknownError when the reference's last answer was lost (and when this one is).
   */
  private async onToken<K extends "tokens" | "pre_auth">(
    request: TokenCharge,
    capability: K,
    operation: string,
    call: (gateway: PaymentCapabilityGateways[K]) => Promise<ProviderPayment>,
  ): Promise<PaymentRecord> {
    if (request.initiator === ChargeInitiator.Merchant && !request.method.merchantInitiated)
      throw MerchantInitiatedNotAllowedError.create({ reference: request.reference });
    const existing = await this.records.find(request.reference);
    if (existing !== null) {
      if (existing.status === PaymentStatus.Unknown)
        throw PaymentUnknownError.create({ reference: existing.reference });
      return existing;
    }
    const gateway = await this.gateways.byConnection(
      request.method.provider,
      request.method.connectionId,
    );
    const port = this.capable(gateway, capability);
    await this.withinCap(gateway, request.reference, request.amount);
    const record = await this.save(this.fresh(gateway, request.reference, request.amount));
    const result = await this.guard(record, operation, () => call(port), true);
    return this.save(
      { ...record, providerRef: result.providerRef, status: result.status },
      record.status,
    );
  }

  /** The refusal of an agent payment for `reason`. */
  private agentRefusal(
    request: AgentCheckoutRequest,
    reason: string,
  ): AgentConfirmationRefusedError {
    return AgentConfirmationRefusedError.create({
      reference: request.reference,
      protocol: request.protocol,
      reason,
    });
  }

  /**
   * Refuses `amount` on an unverified `connected-account` connection above its cap; any other mode has no cap.
   *
   * @throws PreVerificationCapExceededError when the amount is above the cap.
   */
  private async withinCap(
    gateway: PaymentGateway,
    reference: string,
    amount: Money,
  ): Promise<void> {
    if (modeOf(gateway) !== ConnectionMode.ConnectedAccount) return;
    const cap = await this.limits.cap(gateway.id);
    if (cap !== null && (amount.currency !== cap.currency || amount.minor > cap.minor))
      throw PreVerificationCapExceededError.create({ reference });
  }

  /**
   * `gateway` as the port of `capability`.
   *
   * @throws CapabilityUnsupportedError when its driver lacks it.
   */
  private capable<K extends PaymentCapability>(
    gateway: PaymentGateway,
    capability: K,
  ): PaymentGateway & PaymentCapabilityGateways[K] {
    if (hasPaymentCapability(gateway, capability)) return gateway;
    throw CapabilityUnsupportedError.create({ provider: gateway.provider, capability });
  }

  /**
   * Runs the provider call of `operation`. A lost answer marks the payment `unknown`, signals it (`signalUnknown`) and
   * throws `PaymentUnknownError`; any other error marks it `failed` when `creates` (nothing was made at the provider)
   * and is rethrown.
   */
  private async guard<T>(
    record: PaymentRecord,
    operation: string,
    call: () => Promise<T>,
    creates: boolean,
  ): Promise<T> {
    try {
      return await call();
    } catch (error) {
      if (isLostAnswer(error)) {
        await this.save({ ...record, status: PaymentStatus.Unknown }, record.status, false);
        this.signalUnknown(record, operation);
        throw PaymentUnknownError.create({ reference: record.reference }, { cause: error });
      }
      if (creates)
        await this.save({ ...record, status: PaymentStatus.Failed }, record.status, false);
      throw error;
    }
  }

  /**
   * Makes a payment that just moved to `unknown` visible: one warn log line with the reference, provider, connection
   * and operation, and one on the `payment.unknown` counter labelled by provider only (an id is never a label). Each
   * signal is skipped when its port is not bound; neither carries a card, a token, a body or the lost call's error.
   */
  private signalUnknown(record: PaymentRecord, operation: string): void {
    try {
      this.bound(Logger)?.warn(PAYMENT_UNKNOWN_EVENT, {
        reference: record.reference,
        provider: record.provider,
        connectionId: record.connectionId,
        operation,
      });
      this.bound(Metrics)?.counter(PAYMENT_UNKNOWN_METRIC, 1, { provider: record.provider });
    } catch {
      // why: the signal must never replace the `PaymentUnknownError` the caller is about to get
    }
  }

  /** The bound instance of `port` in the injected container, or `undefined` when there is none. */
  private bound<T extends object>(port: AnyClass<T>): T | undefined {
    const container = this.container;
    return container?.has(port) === true ? container.get(port) : undefined;
  }

  /**
   * Writes the audit entry of a manual resolution (ADR 0212): the reference, the state it left and the state it was
   * given, the reason and who resolved it. The actor is the caller's typed actor when given, else the platform with
   * `by` in the fields. Skipped when no `AuditTrail` is bound; a failing write rejects, so the caller's unit of work
   * rolls the resolution back with it.
   */
  private async auditResolution(
    record: PaymentRecord,
    resolved: PaymentRecord,
    actor: Actor | undefined,
  ): Promise<void> {
    const audit = this.bound(AuditTrail);
    if (audit === undefined || resolved.resolution === undefined) return;
    const { at, by, reason } = resolved.resolution;
    await audit.record({
      call: {
        callId: `payment_resolve_${record.reference}_${String(at.getTime())}`,
        type: PaymentService,
        kind: "action",
        key: PAYMENT_RESOLVE_AUDIT_KEY,
        actor: actor ?? RESOLVER_FALLBACK,
        area: ApiArea.Admin,
      },
      at,
      outcome: "ok",
      fields: {
        reference: record.reference,
        provider: record.provider,
        from: record.status,
        to: resolved.status,
        reason,
        by,
      },
    });
  }

  /**
   * The record under `reference`.
   *
   * @throws NotFoundError when there is none.
   */
  private async load(reference: string): Promise<PaymentRecord> {
    const record = await this.records.find(reference);
    if (record === null) throw NotFoundError.create();
    return record;
  }

  /** A new pending record of `gateway` for `reference`. */
  private fresh(
    gateway: PaymentGateway,
    reference: string,
    amount: Money,
    tip?: Money,
  ): PaymentRecord {
    return {
      reference,
      provider: gateway.provider,
      connectionId: gateway.id,
      amount,
      ...(tip === undefined ? {} : { tip }),
      refunded: Money.zero(amount.currency),
      status: PaymentStatus.Pending,
      updatedAt: this.clock.now(),
    };
  }

  /** The record as a lookup target. */
  private targetOf(record: PaymentRecord): PaymentTarget {
    return {
      reference: record.reference,
      ...(record.providerRef === undefined ? {} : { providerRef: record.providerRef }),
    };
  }

  /**
   * Stamps and stores `record`, and returns it. When `from` is given and differs from the new status, the change is
   * audited (`payment.status_changed`, STA-3958): fail closed, so a change whose evidence cannot be written rejects and
   * the caller's unit of work rolls it back, except on a provider call's error path (`failClosed` false), where the
   * provider's error must reach the caller.
   */
  private async save(
    record: PaymentRecord,
    from?: PaymentStatus,
    failClosed = true,
  ): Promise<PaymentRecord> {
    const stamped = { ...record, updatedAt: this.clock.now() };
    await this.records.save(stamped);
    if (from !== undefined && from !== stamped.status)
      await this.statusChanged(stamped, from, failClosed);
    return stamped;
  }

  /**
   * Counts and audits one status change of `record` from `from`: the reference, provider, connection, both states and
   * the amount; labelled by provider and both states (never an id).
   */
  private async statusChanged(
    record: PaymentRecord,
    from: PaymentStatus,
    failClosed: boolean,
  ): Promise<void> {
    await recordAuditEvent(
      this.container,
      {
        event: PAYMENT_STATUS_CHANGED,
        source: PaymentService,
        outcome: "ok",
        at: record.updatedAt,
        fields: {
          reference: record.reference,
          provider: record.provider,
          connectionId: record.connectionId,
          from,
          to: record.status,
          amountMinor: record.amount.minor,
          currency: record.amount.currency,
        },
        labels: { provider: record.provider, from, to: record.status },
      },
      { failClosed },
    );
  }
}
