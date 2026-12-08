/**
 * Stackra file contract:
 * Purpose: proves the web RequirementAttestForm draws the field each answer kind takes, refuses a blank text, an
 *          unticked confirmation and a URL that is not a full address with the catalogue's words, submits the trimmed
 *          answer (a confirmation as "yes"), and shows the catalogue's failure line when the submit rejects.
 * Boundary: jsdom with real HeroUI and React Aria; the English catalogue answers (no I18nProvider mounted).
 * Runtime: browser
 * Governing contract: ADR 0302 (decision 3); ADR 0022 (test placement); STA-3735; WCAG 2.2 SC 3.3.1.
 */
// @vitest-environment jsdom
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";

import { RequirementAttestForm } from "#react/requirement-attest-form/requirement-attest-form";

const QUESTION = { en: "Your privacy policy's address", ar: "عنوان سياسة الخصوصية" };

describe("RequirementAttestForm (web)", () => {
  it("refuses a URL that is not a full address, then submits the trimmed one", async () => {
    const onSubmit = vi.fn(() => Promise.resolve());
    render(
      <RequirementAttestForm
        attestation={{ question: QUESTION, answerKind: "url" }}
        onSubmit={onSubmit}
      />,
    );
    const field = screen.getByRole("textbox", { name: /Your privacy policy's address/ });
    fireEvent.change(field, { target: { value: "example.com/privacy" } });
    fireEvent.click(screen.getByRole("button", { name: "Save answer" }));
    expect(screen.getByText("Enter a full web address that starts with https://")).toBeTruthy();
    expect(onSubmit).not.toHaveBeenCalled();
    fireEvent.change(field, { target: { value: "  https://example.com/privacy " } });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Save answer" }));
    });
    expect(onSubmit).toHaveBeenCalledWith("https://example.com/privacy");
  });

  it("refuses a blank text answer", () => {
    const onSubmit = vi.fn(() => Promise.resolve());
    render(
      <RequirementAttestForm
        attestation={{
          question: { en: "Your D-U-N-S number", ar: "رقم D-U-N-S" },
          answerKind: "text",
        }}
        onSubmit={onSubmit}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Save answer" }));
    expect(screen.getByText("Enter an answer.")).toBeTruthy();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("asks for the switch, then submits a confirmation as yes", async () => {
    const onSubmit = vi.fn(() => Promise.resolve());
    render(
      <RequirementAttestForm
        attestation={{
          question: { en: "Your organisation is enrolled", ar: "مؤسستك مسجّلة" },
          answerKind: "confirm",
        }}
        onSubmit={onSubmit}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Save answer" }));
    expect(screen.getByText("Turn this on to confirm.")).toBeTruthy();
    fireEvent.click(screen.getByRole("switch", { name: /Your organisation is enrolled/ }));
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Save answer" }));
    });
    expect(onSubmit).toHaveBeenCalledWith("yes");
  });

  it("starts from the recorded answer and shows the failure line when the submit rejects", async () => {
    const onSubmit = vi.fn(() => Promise.reject(new Error("server text")));
    render(
      <RequirementAttestForm
        attestation={{
          question: { en: "Your D-U-N-S number", ar: "رقم D-U-N-S" },
          answerKind: "text",
        }}
        answer="123456789"
        onSubmit={onSubmit}
      />,
    );
    expect((screen.getByRole("textbox") as HTMLInputElement).value).toBe("123456789");
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Save answer" }));
    });
    await waitFor(() =>
      expect(screen.getByRole("alert").textContent).toBe(
        "Your answer could not be saved. Try again.",
      ),
    );
    expect(screen.queryByText("server text")).toBeNull();
  });
});
