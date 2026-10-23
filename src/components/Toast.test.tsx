import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { ToastProvider, useToast } from "./Toast";

function ToastHarness({ tone }: { tone: "success" | "error" | "info" }): JSX.Element {
  const { pushToast } = useToast();
  return (
    <button type="button" onClick={() => pushToast({ message: `hello ${tone}`, tone })}>
      Push {tone}
    </button>
  );
}

describe("ToastProvider", () => {
  it("affiche un toast success quand on appelle pushToast (cas nominal)", async () => {
    const user = userEvent.setup();
    render(
      <ToastProvider>
        <ToastHarness tone="success" />
      </ToastProvider>,
    );

    await user.click(screen.getByRole("button", { name: "Push success" }));
    expect(screen.getByTestId("toast-success")).toHaveTextContent("hello success");
  });

  it("le bouton × ferme immédiatement le toast (cas nominal)", async () => {
    const user = userEvent.setup();
    render(
      <ToastProvider>
        <ToastHarness tone="error" />
      </ToastProvider>,
    );

    await user.click(screen.getByRole("button", { name: "Push error" }));
    const toast = screen.getByTestId("toast-error");
    expect(toast).toHaveTextContent("hello error");

    await user.click(screen.getByRole("button", { name: "Fermer la notification" }));
    expect(screen.queryByTestId("toast-error")).not.toBeInTheDocument();
  });

  it("empile plusieurs toasts simultanés (cas nominal)", async () => {
    const user = userEvent.setup();
    render(
      <ToastProvider>
        <ToastHarness tone="success" />
        <ToastHarness tone="info" />
      </ToastProvider>,
    );

    await user.click(screen.getByRole("button", { name: "Push success" }));
    await user.click(screen.getByRole("button", { name: "Push info" }));

    expect(screen.getByTestId("toast-success")).toBeInTheDocument();
    expect(screen.getByTestId("toast-info")).toBeInTheDocument();
  });
});

describe("useToast hors provider", () => {
  it("lève une erreur explicite (cas d'erreur)", async () => {
    function Bad(): JSX.Element {
      useToast();
      return <div />;
    }
    const consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    // `render` du setup ajoute les fournisseurs de l'app : on prend celui de la librairie, sans enveloppe.
    const actual = await vi.importActual<typeof import("@testing-library/react")>("@testing-library/react");
    expect(() => actual.render(<Bad />)).toThrow(/ToastProvider/);
    consoleErrorSpy.mockRestore();
  });
});
