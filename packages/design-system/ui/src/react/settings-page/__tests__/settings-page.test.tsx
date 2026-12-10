/**
 * Stackra file contract:
 * Purpose: proves the web SettingsPage draws a named navigation landmark of grouped sections with `aria-current` on the
 *          current one and a danger-toned danger zone; deep-links sections (a `#fragment` opens its section, a menu
 *          press pushes the fragment, the back button's `hashchange` moves back, `route` sections go through the
 *          nearest RouterProvider); tracks dirty state (the save bar with "Changes wait for Save", the leave question
 *          before a section change or Escape, Keep editing stays, Discard changes drops and moves on, the `ref`
 *          handle); and renders in Arabic, right to left, with logical sides only.
 * Boundary: jsdom with real HeroUI, React Aria and Motion; the theme CSS is not loaded, so classes and attributes are
 *           checked, not looks. The URL is jsdom's own, reset to no fragment before each test.
 * Runtime: browser
 * Governing contract: ADR 0302 (decision 3); ADR 0303 (decision 5); ADR 0312; ADR 0060; WCAG 2.2 SC 1.3.1, 2.4.8,
 *          3.3.4 and 4.1.2; ADR 0022 (test placement); STA-3855.
 */
// @vitest-environment jsdom
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { createRef } from "react";
import { I18nProvider, RouterProvider } from "react-aria-components";

import type { LeaveConfirmationHandle } from "#contracts/types/leave-confirmation-handle.type";
import type { SettingsPageGroup } from "#contracts/types/settings-page-group.type";
import { SettingsPage } from "#react/settings-page/settings-page";
import type { SettingsPageProps } from "#react/settings-page/settings-page.props";

/** A fictional project's sections, with a disabled one and a danger zone. */
const GROUPS: readonly SettingsPageGroup[] = [
  {
    id: "project",
    label: "Project",
    sections: [
      { id: "general", label: "General", icon: "sliders-horizontal", href: "/settings/general" },
      { id: "email", label: "Email", icon: "message-circle", href: "/settings/email" },
      { id: "payments", label: "Payments", href: "/settings/payments", badge: 2 },
      { id: "locked", label: "Locked", isDisabled: true },
    ],
  },
  {
    id: "danger",
    label: "Danger zone",
    tone: "danger",
    sections: [{ id: "delete", label: "Delete project", icon: "trash", href: "/settings/delete" }],
  },
];

/** Physical-side utilities, which break right-to-left. */
const PHYSICAL =
  /(^|\s)-?(m[lr]|p[lr]|left|right|rounded-[lr]|rounded-(tl|tr|bl|br)|border-[lr]|text-(left|right))(-|\s|$)/;

/** The page with test defaults. */
function page(props: Partial<SettingsPageProps> = {}) {
  return <SettingsPage groups={GROUPS} title="Settings" {...props} />;
}

/** The current menu entry's name. */
function currentEntry(): string | null {
  const nav = screen.getByRole("navigation", { name: "Settings sections" });
  return nav.querySelector('[aria-current="page"]')?.textContent ?? null;
}

/** Clicks a menu entry by name. */
async function choose(name: string | RegExp) {
  const nav = screen.getByRole("navigation", { name: "Settings sections" });
  await act(async () => within(nav).getByRole("link", { name }).click());
}

beforeEach(() => {
  window.history.replaceState(null, "", "/");
});

describe("SettingsPage (web)", () => {
  describe("menu", () => {
    it("draws a named nav landmark of grouped lists, the first enabled section current", () => {
      render(page());
      const nav = screen.getByRole("navigation", { name: "Settings sections" });
      const lists = within(nav).getAllByRole("list");
      expect(lists.map((list) => list.getAttribute("aria-labelledby") !== null)).toEqual([
        true,
        true,
      ]);
      expect(within(lists[0] as HTMLElement).getAllByRole("listitem")).toHaveLength(4);
      expect(currentEntry()).toBe("General");
      expect(screen.getByRole("heading", { level: 1, name: "Settings" })).toBeTruthy();
    });

    it("styles the danger zone as danger, in words and colour, and refuses a disabled section", () => {
      render(page());
      const danger = screen.getByRole("link", { name: "Delete project" });
      expect(danger.getAttribute("data-tone")).toBe("danger");
      expect(danger.className).toContain("text-danger");
      expect(screen.getByText("Danger zone").className).toContain("text-danger");
      const nav = screen.getByRole("navigation", { name: "Settings sections" });
      expect(within(nav).getByText("Locked").closest("[href]")).toBeNull();
    });

    it("lists every section in the narrow-width picker, the current one chosen", () => {
      render(page());
      const picker = screen.getByRole("combobox", { name: "Section" }) as HTMLSelectElement;
      expect([...picker.options].map((option) => option.value)).toEqual([
        "general",
        "email",
        "payments",
        "locked",
        "delete",
      ]);
      expect(picker.value).toBe("general");
    });
  });

  describe("deep links", () => {
    it("opens the section the URL fragment names and reports it", () => {
      window.history.replaceState(null, "", "/#email");
      const onSectionChange = vi.fn();
      render(page({ onSectionChange }));
      expect(currentEntry()).toBe("Email");
      expect(onSectionChange).toHaveBeenCalledWith("email");
    });

    it("falls back to the default section for an unknown or disabled fragment", () => {
      window.history.replaceState(null, "", "/#locked");
      render(page({ defaultSectionId: "payments" }));
      expect(currentEntry()).toMatch(/^Payments/);
    });

    it("pushes the fragment on a press, and the back button's hashchange moves back", async () => {
      render(page());
      await choose("Email");
      expect(window.location.hash).toBe("#email");
      expect(currentEntry()).toBe("Email");
      act(() => {
        window.history.replaceState(null, "", "/#general");
        window.dispatchEvent(new HashChangeEvent("hashchange"));
      });
      expect(currentEntry()).toBe("General");
    });

    it("moves through the picker the same way", async () => {
      render(page());
      await act(async () => {
        fireEvent.change(screen.getByRole("combobox", { name: "Section" }), {
          target: { value: "payments" },
        });
      });
      expect(window.location.hash).toBe("#payments");
      expect(currentEntry()).toMatch(/^Payments/);
    });

    it("follows a route section's href through the nearest RouterProvider", async () => {
      const navigate = vi.fn();
      const onSectionChange = vi.fn();
      render(
        <RouterProvider navigate={navigate}>
          {page({ routing: "route", sectionId: "general", onSectionChange })}
        </RouterProvider>,
      );
      expect(screen.getByRole("link", { name: "Email" }).getAttribute("href")).toBe(
        "/settings/email",
      );
      await choose("Email");
      expect(navigate).toHaveBeenCalledWith("/settings/email", undefined);
      expect(onSectionChange).toHaveBeenCalledWith("email");
    });
  });

  describe("dirty state", () => {
    it("shows the save bar with its message only while dirty", () => {
      const { rerender } = render(page({ onSave: vi.fn(), onDiscard: vi.fn() }));
      expect(screen.queryByRole("region", { name: "Unsaved changes" })).toBeNull();
      rerender(page({ isDirty: true, onSave: vi.fn(), onDiscard: vi.fn() }));
      const bar = screen.getByRole("region", { name: "Unsaved changes" });
      expect(within(bar).getByText("Changes wait for Save")).toBeTruthy();
      expect(within(bar).getByRole("button", { name: "Save" })).toBeTruthy();
    });

    it("asks before leaving a dirty section: Keep editing stays, Discard changes drops and moves", async () => {
      const onDiscard = vi.fn();
      render(page({ isDirty: true, onSave: vi.fn(), onDiscard }));
      await choose("Email");
      const dialog = screen.getByRole("alertdialog", { name: "Discard unsaved changes?" });
      await act(async () => within(dialog).getByRole("button", { name: "Keep editing" }).click());
      await vi.waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
      expect(currentEntry()).toBe("General");
      expect(window.location.hash).toBe("");
      expect(onDiscard).not.toHaveBeenCalled();

      await choose("Email");
      await act(async () => screen.getByRole("button", { name: "Discard changes" }).click());
      await vi.waitFor(() => expect(currentEntry()).toBe("Email"));
      expect(onDiscard).toHaveBeenCalledOnce();
      expect(window.location.hash).toBe("#email");
    });

    it("holds a dirty route change back until the person discards", async () => {
      const navigate = vi.fn();
      render(
        <RouterProvider navigate={navigate}>
          {page({ routing: "route", sectionId: "general", isDirty: true, onDiscard: vi.fn() })}
        </RouterProvider>,
      );
      await choose("Email");
      expect(navigate).not.toHaveBeenCalled();
      await act(async () => screen.getByRole("button", { name: "Discard changes" }).click());
      await vi.waitFor(() => expect(navigate).toHaveBeenCalledWith("/settings/email", undefined));
    });

    it("closes on Escape at once while clean, and asks first while dirty", async () => {
      const onClose = vi.fn();
      const { rerender } = render(page({ onClose }));
      expect(screen.getByRole("button", { name: "Close settings" })).toBeTruthy();
      await act(async () => {
        fireEvent.keyDown(document.body, { key: "Escape" });
      });
      expect(onClose).toHaveBeenCalledOnce();

      rerender(page({ onClose, isDirty: true }));
      await act(async () => {
        fireEvent.keyDown(document.body, { key: "Escape" });
      });
      expect(screen.getByRole("alertdialog", { name: "Discard unsaved changes?" })).toBeTruthy();
      expect(onClose).toHaveBeenCalledOnce();
    });

    it("hands the app's router blocker the same question through ref", async () => {
      const ref = createRef<LeaveConfirmationHandle>();
      const confirmLeave = vi.fn(() => false);
      const { rerender } = render(page({ ref, confirmLeave }));
      await expect(ref.current?.confirmLeave()).resolves.toBe(true);
      expect(confirmLeave).not.toHaveBeenCalled();
      rerender(page({ ref, confirmLeave, isDirty: true }));
      await expect(ref.current?.confirmLeave()).resolves.toBe(false);
      expect(confirmLeave).toHaveBeenCalledOnce();
    });
  });

  describe("Arabic, right to left", () => {
    it("renders the Arabic words, the landmark named in Arabic and logical sides only", () => {
      const { container } = render(
        <I18nProvider locale="ar">
          <div dir="rtl" lang="ar">
            <SettingsPage
              title="عام"
              navLabel="أقسام الإعدادات"
              sectionPickerLabel="القسم"
              footerNote="مشتركة مع أعضاء المشروع."
              groups={[
                {
                  id: "project",
                  label: "المشروع",
                  sections: [
                    { id: "general", label: "عام" },
                    { id: "email", label: "البريد الإلكتروني" },
                  ],
                },
                {
                  id: "danger",
                  label: "منطقة الخطر",
                  tone: "danger",
                  sections: [{ id: "delete", label: "حذف المشروع" }],
                },
              ]}
            />
          </div>
        </I18nProvider>,
      );
      const nav = screen.getByRole("navigation", { name: "أقسام الإعدادات" });
      expect(nav.querySelector('[aria-current="page"]')?.textContent).toBe("عام");
      expect(screen.getByRole("combobox", { name: "القسم" })).toBeTruthy();
      expect(screen.getByText("مشتركة مع أعضاء المشروع.")).toBeTruthy();
      const classes = [...container.querySelectorAll("[class]")].map(
        (element) => element.getAttribute("class") ?? "",
      );
      expect(classes.length).toBeGreaterThan(0);
      for (const list of classes) expect(list).not.toMatch(PHYSICAL);
    });
  });
});
