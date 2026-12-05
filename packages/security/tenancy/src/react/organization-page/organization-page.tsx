/**
 * Stackra file contract:
 * Purpose: `OrganizationPage`, the tenancy kit's organisation settings page: the profile (name, legal name, default
 *          language, time zone, with the fixed handle and market beside them) read and saved through the
 *          `TenantProfile` port, then the legal entities and the domains the host lists. The profile form validates
 *          through a schema handle (`useSchemaForm(TenantProfileInput)`): an empty name, language or time zone, a
 *          malformed language tag and an unknown zone are refused on the field before any call, in the host's words
 *          when it gives them (the schema's `tenancy::forms.*` words in the active language otherwise), and a server's
 *          `input_invalid` refusal puts its `fieldErrors` on the fields it shows, else the alert (STA-3298, review M2,
 *          L7). A language tag stored as `ar_SA` is shown and kept as `ar-SA` and never blocks a save (review L8).
 * Boundary: composition of @stackra/ui (PageHeader, Form, FormSection, Section, PropertyList, TextField,
 *           StatusBadge) over the container's `TenantProfile`. A save sends only the fields that changed; a failed
 *           read shows an ErrorState with a retry, a failed save a danger Alert (announced), a done save a status
 *           line. The page reaches no other resource. The form validates through ARIA (the `Form` default), never the
 *           browser's own checks, so every message is the page's and is announced.
 * Runtime: browser
 * Governing contract: ADR 0504 (module UI kits); ADR 0260 (client ports); ADR 0165 (UI through @stackra/ui); ADR 0055
 *                     (forms); STA-3298; WCAG 2.2 SC 3.3.1, 4.1.3.
 */
import { useContainer } from "@stackra/container/react";
import {
  Alert,
  Button,
  ErrorState,
  Form,
  FormSection,
  PageHeader,
  PageSkeleton,
  PropertyList,
  Section,
  StatusBadge,
  Text,
  TextField,
  useSchemaForm,
} from "@stackra/ui/react";
import { type ReactElement, useCallback, useEffect, useState } from "react";

import { normaliseLocaleTag } from "#contracts/functions/normalise-locale-tag.function";
import { TenantProfile } from "#contracts/ports/tenant-profile.port";
import { TenantProfileInput } from "#contracts/schemas/tenant-profile-input.schema";
import type { TenantProfileView } from "#contracts/types/tenant-profile-view.type";
import type { OrganizationPageProps } from "#react/organization-page/organization-page.props";
// Shared by both kit forms: a refused field's message, and the fields a server's refusal names.
import { fieldMessageOf } from "#react/functions/field-message-of.function";
import { useTenancyText } from "#react/hooks/use-tenancy-text";
import { refusedFieldsOf } from "#react/functions/refused-fields-of.function";

/** The editable fields, as the form holds them: the `TenantProfileInput` shape. */
type Draft = Pick<TenantProfileInput, "name" | "legalName" | "defaultLocale" | "timeZone">;

/** The empty form, before the profile is read. */
const EMPTY_DRAFT: Draft = { name: "", legalName: "", defaultLocale: "", timeZone: "" };

/** The form's start from a profile. */
const draftOf = (profile: TenantProfileView): Draft => ({
  name: profile.name,
  legalName: profile.legalName ?? "",
  // A tag stored as `ar_SA` shows, and compares, as `ar-SA`, so a save of another field never sends or blocks on it.
  defaultLocale: normaliseLocaleTag(profile.defaultLocale),
  timeZone: profile.timeZone,
});

/** Every section, in the default order. */
const ALL_SECTIONS = ["profile", "legal-entities", "domains"] as const;

/**
 * The organisation settings page.
 *
 * @example
 * <OrganizationPage domains={domains} labels={labels} />
 */
export function OrganizationPage({
  sections = ALL_SECTIONS,
  legalEntities,
  domains,
  onSaved,
  labels,
}: OrganizationPageProps): ReactElement {
  const port = useContainer().get(TenantProfile);
  const [profile, setProfile] = useState<TenantProfileView | null>(null);
  // The profile form: its values, its checks (`TenantProfileInput`) and its field errors live in the schema handle.
  const form = useSchemaForm(TenantProfileInput, { defaultValues: EMPTY_DRAFT });
  // react-hook-form's `reset` keeps its identity for the form's life, unlike the handle object around it.
  const { reset } = form;
  // The schema's messages are `tenancy::` keys, shown in the active language when the host gives no words.
  const tt = useTenancyText();
  const [isLoadFailed, setLoadFailed] = useState(false);
  const [isSaving, setSaving] = useState(false);
  const [saved, setSaved] = useState<"idle" | "done" | "failed">("idle");

  // `isLive` is false once the page is gone, so a late answer sets nothing.
  const read = useCallback(
    (isLive: () => boolean) =>
      port.get().then(
        (answer) => {
          if (!isLive()) return;
          setProfile(answer);
          reset(draftOf(answer));
        },
        () => {
          if (isLive()) setLoadFailed(true);
        },
      ),
    [port, reset],
  );
  useEffect(() => {
    let isLive = true;
    void read(() => isLive);
    return () => {
      isLive = false;
    };
  }, [read]);

  /**
   * The binding of a profile field, with the "saved" line cleared on each change, so a done save is never announced
   * over a newer edit.
   */
  const bind = (name: keyof Draft) => {
    const binding = form.field(name);
    return {
      ...binding,
      onChange: (value: string) => {
        setSaved("idle");
        binding.onChange?.(value);
      },
    };
  };

  /**
   * The message under a profile field: a server's as it came, else the host's words for an empty field
   * (`labels.required`) or a malformed one (`invalid`), else the schema's own fallback.
   */
  const errorOf = (name: keyof Draft, invalid?: string): string | undefined =>
    fieldMessageOf(
      form.formState.errors[name],
      form.getValues(name),
      { required: labels.required, invalid },
      tt,
    );

  /** Saves the checked values: `handleSubmit` calls it only when every field holds, with the values trimmed. */
  const save = async (draft: Draft) => {
    if (profile === null) return;
    const start = draftOf(profile);
    // Only the fields that changed are sent, so a save never overwrites a field someone else changed meanwhile.
    const changed = Object.fromEntries(
      Object.entries(draft).filter(([field, value]) => start[field as keyof Draft] !== value),
    ) as Partial<Draft>;
    setSaving(true);
    setSaved("idle");
    try {
      const next = await port.update(changed);
      setProfile(next);
      form.reset(draftOf(next));
      setSaved("done");
      onSaved?.(next);
    } catch (error) {
      // A server's field refusals go on their fields, where the person fixes them; anything else is the alert.
      const refused = refusedFieldsOf(error);
      // Only a field the form shows can carry an error; a refusal naming none (`{}`, the logo, another path) falls
      // back to the alert, so it never vanishes.
      const shown = Object.entries(refused ?? {}).filter(([path]) =>
        Object.hasOwn(EMPTY_DRAFT, path),
      );
      if (shown.length === 0) setSaved("failed");
      else
        for (const [path, message] of shown)
          form.setError(path as keyof Draft, { type: "server", message });
    } finally {
      setSaving(false);
    }
  };

  const header = <PageHeader title={labels.title} description={labels.description} />;
  if (isLoadFailed)
    return (
      <div className="flex flex-col gap-6">
        {header}
        <ErrorState
          title={labels.loadFailed}
          retry={{
            label: labels.retry,
            onPress: () => {
              setLoadFailed(false);
              void read(() => true);
            },
          }}
        />
      </div>
    );
  if (profile === null) return <PageSkeleton loadingLabel={labels.loading} />;

  const section = {
    profile: (
      // Checked by the schema handle through ARIA: an empty or malformed field is marked and named on the field, and
      // `save` runs only when every field holds (STA-3298).
      <Form key="profile" form={form} onSubmit={form.handleSubmit(save)}>
        <FormSection title={labels.profile}>
          <PropertyList
            columns="auto"
            items={[
              { id: "handle", label: labels.handle, value: profile.handle },
              { id: "market", label: labels.market, value: profile.market },
            ]}
          />
          <TextField
            {...bind("name")}
            label={labels.name}
            isRequired
            errorMessage={errorOf("name")}
          />
          <TextField
            {...bind("legalName")}
            label={labels.legalName}
            errorMessage={errorOf("legalName")}
          />
          <TextField
            {...bind("defaultLocale")}
            label={labels.defaultLocale}
            isRequired
            errorMessage={errorOf("defaultLocale", labels.localeInvalid)}
          />
          <TextField
            {...bind("timeZone")}
            label={labels.timeZone}
            isRequired
            errorMessage={errorOf("timeZone", labels.timeZoneInvalid)}
          />
        </FormSection>
        {saved === "failed" && <Alert tone="danger" title={labels.saveFailed} />}
        <div className="flex items-center gap-3">
          <Button type="submit" isLoading={isSaving}>
            {labels.save}
          </Button>
          <Text role="status" tone="success" type="small">
            {saved === "done" ? labels.saved : ""}
          </Text>
        </div>
      </Form>
    ),
    "legal-entities":
      legalEntities === undefined ? null : (
        <Section key="legal-entities" title={labels.legalEntities} headingLevel={2}>
          <PropertyList
            emptyValue={labels.noTaxNumber}
            items={legalEntities.map((entity) => ({
              id: entity.id,
              label: entity.name,
              value: entity.taxNumber,
            }))}
          />
        </Section>
      ),
    domains:
      domains === undefined ? null : (
        <Section key="domains" title={labels.domains} headingLevel={2}>
          <PropertyList
            items={domains.map((domain) => ({
              id: domain.id,
              label: domain.host,
              value: (
                <StatusBadge tone={domain.isVerified ? "success" : "warning"}>
                  {domain.isVerified ? labels.verified : labels.unverified}
                </StatusBadge>
              ),
            }))}
          />
        </Section>
      ),
  };

  return (
    <div className="flex flex-col gap-6">
      {header}
      {sections.map((name) => section[name])}
    </div>
  );
}
