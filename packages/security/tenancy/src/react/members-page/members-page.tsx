/**
 * Stackra file contract:
 * Purpose: `MembersPage`, the tenancy kit's members settings page: the active tenant's members (name, role, kind)
 *          with a role choice and a remove button on each, the invitations with their status and a revoke button on
 *          each pending one, and an invite dialog (email, role, and kind when outside members are allowed) validated
 *          through a schema handle (`useSchemaForm(TenantInviteInput)`): an empty or malformed email and an empty role
 *          are refused on the field before any call, in the host's words (`labels.required`, `labels.emailInvalid`)
 *          when it gives them (the schema's `tenancy::forms.*` words in the active language otherwise), and a server's
 *          `input_invalid` refusal puts its `fieldErrors` on the fields the dialog shows, else the alert (review M2,
 *          L7).
 * Boundary: composition of @stackra/ui (PageHeader, Table, Select, Button, StatusBadge, Modal, Form, TextField,
 *           AlertDialog, Alert, ErrorState) over the container's `TenantMembers` port. The form validates through ARIA
 *           (the `Form` default), never the browser's own checks, so every message is the page's and is announced. Both tables page by the port's
 *           cursor. A refused change shows the host's words for its code (`last_owner_refused`,
 *           `external_role_not_allowed`), any other failure its `failed` words, in a danger Alert (announced). A
 *           member without a name shows the host's `unnamedMember` words. The roles are the host's: tenancy does not
 *           depend on @stackra/iam.
 * Runtime: browser
 * Governing contract: ADR 0504 (module UI kits); ADR 0260 (client ports); ADR 0208 (memberships); OS ADR 0010
 *                     (external members); ADR 0140 (refusal codes); ADR 0165 (UI through @stackra/ui); ADR 0055
 *                     (forms); STA-3298; WCAG 2.2 SC 3.3.1, 4.1.3.
 */
import { useContainer } from "@stackra/container/react";
import type { SelectItem } from "@stackra/ui/contracts";
import {
  Alert,
  AlertDialog,
  Button,
  EmptyState,
  ErrorState,
  Form,
  Modal,
  PageHeader,
  Select,
  StatusBadge,
  Table,
  TextField,
  useSchemaForm,
} from "@stackra/ui/react";
import { type ReactElement, useCallback, useEffect, useState } from "react";

import { TenantMembers } from "#contracts/ports/tenant-members.port";
import { TenantInviteInput } from "#contracts/schemas/tenant-invite-input.schema";
import type { TenantInvitation } from "#contracts/types/tenant-invitation.type";
import type { TenantMember } from "#contracts/types/tenant-member.type";
import type { MembersPageProps } from "#react/members-page/members-page.props";
// Shared by both kit forms: a refused field's message, and the fields a server's refusal names.
import { fieldMessageOf } from "#react/functions/field-message-of.function";
import { useTenancyText } from "#react/hooks/use-tenancy-text";
import { refusedFieldsOf } from "#react/functions/refused-fields-of.function";

/** One page of a cursor list. */
interface Page<T> {
  readonly items: readonly T[];
  readonly nextCursor: string | null;
}

/** A cursor list: its rows so far, whether it is loading or failed, and how to load more, reload or edit it. */
function usePages<T>(load: (cursor: string | undefined) => Promise<Page<T>>) {
  const [state, setState] = useState<Page<T> & { readonly status: "loading" | "ready" | "failed" }>(
    {
      items: [],
      nextCursor: null,
      status: "loading",
    },
  );
  // `isLive` is false once the page is gone, so a late answer sets nothing.
  const first = useCallback(
    (isLive: () => boolean) =>
      load(undefined).then(
        (page) => {
          if (isLive())
            setState({ items: page.items, nextCursor: page.nextCursor, status: "ready" });
        },
        () => {
          if (isLive()) setState((current) => ({ ...current, status: "failed" }));
        },
      ),
    [load],
  );
  useEffect(() => {
    let isLive = true;
    void first(() => isLive);
    return () => {
      isLive = false;
    };
  }, [first]);
  const loadMore = () => {
    if (state.nextCursor === null || state.status === "loading") return;
    const cursor = state.nextCursor;
    setState((current) => ({ ...current, status: "loading" }));
    load(cursor).then(
      (page) =>
        setState((current) => ({
          items: [...current.items, ...page.items],
          nextCursor: page.nextCursor,
          status: "ready",
        })),
      () => setState((current) => ({ ...current, status: "failed" })),
    );
  };
  const reload = () => {
    setState((current) => ({ ...current, status: "loading" }));
    void first(() => true);
  };
  const edit = (change: (items: readonly T[]) => readonly T[]) =>
    setState((current) => ({ ...current, items: change(current.items) }));
  return { ...state, loadMore, reload, edit };
}

/** The host's words for a failed change: its refusal code's, else the general ones. */
function failureOf(error: unknown, labels: MembersPageProps["labels"]): string {
  // The codes of LastOwnerRefusedError and ExternalRoleNotAllowedError; a client's rebuilt error carries only the code.
  const code = (error as { readonly code?: unknown } | null)?.code;
  if (code === "last_owner_refused") return labels.lastOwner;
  if (code === "external_role_not_allowed") return labels.externalRole;
  return labels.failed;
}

/** The badge tone of each invitation status. */
const STATUS_TONE = {
  pending: "warning",
  accepted: "success",
  revoked: "default",
  expired: "default",
} as const;

/**
 * The members settings page.
 *
 * @example
 * <MembersPage roles={roles} allowExternal onInvited={() => toast.show(sent)} labels={labels} />
 */
export function MembersPage({
  roles,
  inviteRoles,
  allowExternal = false,
  onInvited,
  labels,
}: MembersPageProps): ReactElement {
  const port = useContainer().get(TenantMembers);
  const members = usePages(useCallback((cursor?: string) => port.list({ cursor }), [port]));
  const invitations = usePages(
    useCallback((cursor?: string) => port.invitations({ cursor }), [port]),
  );
  const [failure, setFailure] = useState<string | null>(null);
  const [removing, setRemoving] = useState<TenantMember | null>(null);
  const inviteChoices: readonly SelectItem[] =
    inviteRoles === undefined ? roles : roles.filter((role) => inviteRoles.includes(role.id));
  const [isInviting, setInviting] = useState(false);
  // The invite form: its values, its checks (`TenantInviteInput`) and its field errors live in the schema handle.
  const inviteStart = { email: "", role: inviteChoices[0]?.id ?? "", kind: "internal" as const };
  const form = useSchemaForm(TenantInviteInput, { defaultValues: inviteStart });
  // The schema's messages are `tenancy::` keys, shown in the active language when the host gives no words.
  const tt = useTenancyText();
  const [isSending, setSending] = useState(false);
  const [inviteFailure, setInviteFailure] = useState<string | null>(null);

  const nameOf = (member: TenantMember) => member.name ?? labels.unnamedMember;
  const roleName = (code: string) => roles.find((choice) => choice.id === code)?.label ?? code;
  const kindName = (value: TenantMember["kind"]) =>
    value === "external" ? labels.external : labels.internal;

  const run = async (work: () => Promise<void>) => {
    setFailure(null);
    try {
      await work();
    } catch (error) {
      setFailure(failureOf(error, labels));
    }
  };

  const changeRole = (member: TenantMember, next: string) =>
    run(async () => {
      await port.changeRole({ membershipId: member.membershipId, role: next });
      members.edit((rows) =>
        rows.map((row) =>
          row.membershipId === member.membershipId ? { ...row, role: next } : row,
        ),
      );
    });

  const remove = (member: TenantMember) =>
    run(async () => {
      await port.remove(member.membershipId);
      members.edit((rows) => rows.filter((row) => row.membershipId !== member.membershipId));
    });

  const revoke = (invitation: TenantInvitation) =>
    run(async () => {
      await port.revokeInvitation(invitation.id);
      invitations.edit((rows) =>
        rows.map((row) => (row.id === invitation.id ? { ...row, status: "revoked" } : row)),
      );
    });

  /** The invite fields the dialog draws, so a server's field refusal lands only where it can be seen. */
  const inviteFields: readonly string[] = allowExternal
    ? ["email", "role", "kind"]
    : ["email", "role"];

  /** Sends a checked invite: `handleSubmit` calls it only when every field holds. */
  const invite = async (values: TenantInviteInput) => {
    setSending(true);
    setInviteFailure(null);
    try {
      const { invitationId } = await port.invite({
        email: values.email,
        role: values.role,
        kind: allowExternal ? values.kind : "internal",
      });
      setInviting(false);
      form.reset(inviteStart);
      invitations.reload();
      onInvited?.(invitationId);
    } catch (error) {
      // A server's field refusals go on their fields, where the person fixes them; anything else is an alert.
      const refused = refusedFieldsOf(error);
      // Only a field the dialog shows can carry an error; a refusal naming none (`{}`, a hidden `kind`, another
      // path) falls back to the alert, so it never vanishes.
      const shown = Object.entries(refused ?? {}).filter(([path]) => inviteFields.includes(path));
      if (shown.length === 0) setInviteFailure(failureOf(error, labels));
      else
        for (const [path, message] of shown)
          form.setError(path as keyof TenantInviteInput, { type: "server", message });
    } finally {
      setSending(false);
    }
  };

  /**
   * The message under an invite field: a server's as it came, else the host's words for an empty field
   * (`labels.required`) or a malformed one (`invalid`), else the schema's own fallback.
   */
  const errorOf = (name: keyof TenantInviteInput, invalid?: string): string | undefined =>
    fieldMessageOf(
      form.formState.errors[name],
      form.getValues(name),
      { required: labels.required, invalid },
      tt,
    );

  const memberRows = members.items.map((member) => ({ ...member, id: member.membershipId }));
  const memberColumns = [
    { id: "name", label: labels.name, isRowHeader: true },
    { id: "role", label: labels.role },
    ...(allowExternal ? [{ id: "kind", label: labels.kind }] : []),
    { id: "actions", label: labels.actions },
  ];

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={labels.title}
        description={labels.description}
        actions={[
          {
            id: "invite",
            label: labels.invite,
            onPress: () => {
              setInviteFailure(null);
              // Each opening starts clean: no values or errors left from a dialog that was cancelled.
              form.reset(inviteStart);
              setInviting(true);
            },
          },
        ]}
      />
      {failure !== null && <Alert tone="danger" title={failure} />}
      {members.status === "failed" ? (
        <ErrorState
          title={labels.loadFailed}
          retry={{ label: labels.retry, onPress: members.reload }}
        />
      ) : (
        <Table
          label={labels.members}
          items={memberRows}
          columns={memberColumns}
          isLoading={members.status === "loading"}
          loadingLabel={labels.loadingMembers}
          hasMore={members.nextCursor !== null}
          onLoadMore={members.loadMore}
          emptyState={<EmptyState title={labels.noMembers} />}
          renderCell={(member, column) => {
            if (column.id === "name") return <span dir="auto">{nameOf(member)}</span>;
            if (column.id === "kind") return kindName(member.kind);
            if (column.id === "role")
              return (
                <Select
                  aria-label={`${labels.role}: ${nameOf(member)}`}
                  items={roles}
                  value={member.role}
                  onChange={(next) => {
                    if (next !== null && next !== member.role) void changeRole(member, next);
                  }}
                />
              );
            return (
              <Button
                variant="danger-soft"
                size="sm"
                label={`${labels.remove}: ${nameOf(member)}`}
                onPress={() => setRemoving(member)}
              >
                {labels.remove}
              </Button>
            );
          }}
        />
      )}
      {invitations.status === "failed" ? (
        <ErrorState
          title={labels.loadFailed}
          retry={{ label: labels.retry, onPress: invitations.reload }}
        />
      ) : (
        <Table
          label={labels.invitations}
          items={invitations.items}
          columns={[
            { id: "email", label: labels.email, isRowHeader: true },
            { id: "role", label: labels.role },
            { id: "status", label: labels.status },
            { id: "actions", label: labels.actions },
          ]}
          isLoading={invitations.status === "loading"}
          loadingLabel={labels.loadingInvitations}
          hasMore={invitations.nextCursor !== null}
          onLoadMore={invitations.loadMore}
          emptyState={<EmptyState title={labels.noInvitations} />}
          renderCell={(invitation, column) => {
            if (column.id === "email") return <span dir="ltr">{invitation.email}</span>;
            if (column.id === "role") return roleName(invitation.role);
            if (column.id === "status")
              return (
                <StatusBadge tone={STATUS_TONE[invitation.status]}>
                  {labels.statuses[invitation.status]}
                </StatusBadge>
              );
            return invitation.status === "pending" ? (
              <Button
                variant="secondary"
                size="sm"
                label={`${labels.revoke}: ${invitation.email}`}
                onPress={() => void revoke(invitation)}
              >
                {labels.revoke}
              </Button>
            ) : null;
          }}
        />
      )}
      <Modal isOpen={isInviting} onOpenChange={setInviting}>
        <Modal.Header>
          <Modal.Title>{labels.inviteTitle}</Modal.Title>
        </Modal.Header>
        {/* Checked by the schema handle through ARIA: an empty or malformed field is marked and named on the field,
            and `invite` runs only when every field holds (STA-3298). */}
        <Form form={form} onSubmit={form.handleSubmit(invite)}>
          <Modal.Body className="flex flex-col gap-4">
            {inviteFailure !== null && <Alert tone="danger" title={inviteFailure} />}
            <TextField
              {...form.field("email")}
              label={labels.email}
              type="email"
              isRequired
              errorMessage={errorOf("email", labels.emailInvalid)}
            />
            <Select
              {...form.field("role")}
              label={labels.role}
              isRequired
              items={inviteChoices}
              // An empty choice is the form's "", which the Select shows as no choice.
              value={form.watch("role") || null}
              onChange={(next) =>
                form.field("role").onChange?.(typeof next === "string" ? next : "")
              }
              errorMessage={errorOf("role")}
            />
            {allowExternal && (
              <Select
                {...form.field("kind")}
                label={labels.kind}
                isRequired
                items={[
                  { id: "internal", label: labels.internal },
                  { id: "external", label: labels.external },
                ]}
                onChange={(next) =>
                  form.field("kind").onChange?.(next === "external" ? "external" : "internal")
                }
                errorMessage={errorOf("kind")}
              />
            )}
          </Modal.Body>
          <Modal.Footer>
            <Button variant="secondary" onPress={() => setInviting(false)}>
              {labels.cancel}
            </Button>
            <Button type="submit" isLoading={isSending}>
              {labels.invite}
            </Button>
          </Modal.Footer>
        </Form>
      </Modal>
      <AlertDialog
        isOpen={removing !== null}
        onOpenChange={(isOpen) => {
          if (!isOpen) setRemoving(null);
        }}
        tone="danger"
        title={labels.removeTitle}
        description={labels.removeDescription}
        confirmLabel={labels.removeConfirm}
        cancelLabel={labels.cancel}
        onConfirm={() => {
          if (removing !== null) void remove(removing);
          setRemoving(null);
        }}
        onCancel={() => setRemoving(null)}
      />
    </div>
  );
}
