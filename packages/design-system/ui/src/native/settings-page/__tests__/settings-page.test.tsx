/**
 * Stackra file contract:
 * Purpose: proves the native SettingsPage lists every section in its picker with the current one chosen, changes
 *          section through the picker, follows a `route` section's href through the router seam, asks before leaving
 *          a dirty section (staying keeps it, leaving discards and moves), shows the save bar with "Changes wait for
 *          Save" only while dirty, and guards the close button.
 * Boundary: React Native does not render in vitest: react-native and the native parts the page composes are replaced
 *           by recording stand-ins that render plain DOM, so what reaches them is checked, not their rendering.
 * Runtime: node
 * Governing contract: ADR 0302 (decision 3); ADR 0312; ADR 0022 (test placement); STA-3855.
 */
// @vitest-environment jsdom
import { act, fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";

import type { SettingsPageGroup } from "#contracts/types/settings-page-group.type";
import { SettingsPage } from "#native/settings-page/settings-page";

const followHref = vi.fn();

vi.mock("react-native", () => ({
  View: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
}));
vi.mock("#native/text/text", () => ({
  Text: ({ children }: { children?: ReactNode }) => <span>{children}</span>,
}));
vi.mock("#native/heading/heading", () => ({
  Heading: ({ children }: { children?: ReactNode }) => <h1>{children}</h1>,
}));
vi.mock("#native/icon-button/icon-button", () => ({
  IconButton: ({ label, onPress }: { label: string; onPress: () => void }) => (
    <button type="button" onClick={onPress}>
      {label}
    </button>
  ),
}));
vi.mock("#native/native-select/native-select", () => ({
  NativeSelect: ({
    label,
    items,
    value,
    onChange,
  }: {
    label: string;
    items: readonly { id: string; label: string }[];
    value: string | null;
    onChange: (id: string | null) => void;
  }) => (
    <select
      aria-label={label}
      value={value ?? ""}
      onChange={(event) => onChange(event.target.value)}
    >
      {items.map((item) => (
        <option key={item.id} value={item.id}>
          {item.label}
        </option>
      ))}
    </select>
  ),
}));
vi.mock("#native/save-bar/save-bar", () => ({
  SaveBar: ({ isDirty, message }: { isDirty: boolean; message: string }) =>
    isDirty ? <div role="region">{message}</div> : null,
}));
vi.mock("#native/leave-confirmation/leave-confirmation", () => ({
  LeaveConfirmation: () => null,
}));
vi.mock("#native/router-provider/follow-href.function", () => ({
  followHref: (...args: unknown[]) => followHref(...args),
}));

const GROUPS: readonly SettingsPageGroup[] = [
  {
    id: "project",
    label: "Project",
    sections: [
      { id: "general", label: "General", href: "/settings/general" },
      { id: "email", label: "Email", href: "/settings/email" },
    ],
  },
  {
    id: "danger",
    label: "Danger zone",
    tone: "danger",
    sections: [{ id: "delete", label: "Delete" }],
  },
];

/** Picks a section in the picker. */
async function pick(id: string) {
  await act(async () => {
    fireEvent.change(screen.getByRole("combobox", { name: "Section" }), { target: { value: id } });
  });
}

beforeEach(() => followHref.mockClear());

describe("SettingsPage (native)", () => {
  it("lists every section in the picker, the first one chosen, under the page heading", () => {
    render(<SettingsPage groups={GROUPS} title="General" />);
    const picker = screen.getByRole("combobox", { name: "Section" }) as HTMLSelectElement;
    expect([...picker.options].map((option) => option.value)).toEqual([
      "general",
      "email",
      "delete",
    ]);
    expect(picker.value).toBe("general");
    expect(screen.getByRole("heading", { name: "General" })).toBeTruthy();
  });

  it("changes section through the picker and follows a route href through the router seam", async () => {
    const onSectionChange = vi.fn();
    render(
      <SettingsPage
        groups={GROUPS}
        title="General"
        routing="route"
        onSectionChange={onSectionChange}
      />,
    );
    await pick("email");
    expect(onSectionChange).toHaveBeenCalledWith("email");
    expect(followHref).toHaveBeenCalledWith("/settings/email", null, expect.any(String));
  });

  it("asks before leaving a dirty section: staying keeps it, leaving discards and moves", async () => {
    const onDiscard = vi.fn();
    const onSectionChange = vi.fn();
    const confirmLeave = vi.fn().mockResolvedValueOnce(false).mockResolvedValueOnce(true);
    render(
      <SettingsPage
        groups={GROUPS}
        title="General"
        isDirty
        onSave={vi.fn()}
        onDiscard={onDiscard}
        confirmLeave={confirmLeave}
        onSectionChange={onSectionChange}
      />,
    );
    expect(screen.getByRole("region").textContent).toBe("Changes wait for Save");
    await pick("email");
    expect(onSectionChange).not.toHaveBeenCalled();
    await pick("email");
    expect(onDiscard).toHaveBeenCalledOnce();
    expect(onSectionChange).toHaveBeenCalledWith("email");
  });

  it("guards the close button the same way", async () => {
    const onClose = vi.fn();
    const confirmLeave = vi.fn().mockResolvedValue(false);
    render(
      <SettingsPage
        groups={GROUPS}
        title="General"
        isDirty
        confirmLeave={confirmLeave}
        onClose={onClose}
      />,
    );
    await act(async () => screen.getByRole("button", { name: "Close settings" }).click());
    expect(confirmLeave).toHaveBeenCalledOnce();
    expect(onClose).not.toHaveBeenCalled();
  });
});
