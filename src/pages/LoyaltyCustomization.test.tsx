import React from "react";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ThemeProvider } from "../contexts/ThemeContext";
import { LoyaltyCustomization } from "./LoyaltyCustomization";

const WHEEL_THEME_STORAGE_KEY = "revyu.wheelTheme.v1";
const WHEEL_BRANDING_STORAGE_KEY = "revyu.wheelBranding.v1";

const renderPage = () =>
  render(
    <ThemeProvider>
      <LoyaltyCustomization />
    </ThemeProvider>,
  );

describe("LoyaltyCustomization", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    window.localStorage.clear();
  });

  it("affiche le jeu 'ROUE DE LA FORTUNE' et le lien d’aperçu vers /play", () => {
    renderPage();

    expect(screen.getByText("CHOIX DU JEU")).toBeInTheDocument();
    expect(screen.getAllByText("ROUE DE LA FORTUNE").length).toBeGreaterThan(0);
    expect(screen.getByText("Perdu")).toBeInTheDocument();
    expect(screen.queryByText("Roue")).not.toBeInTheDocument();

    const previewLink = screen.getByRole("link", { name: /Voir/i });
    expect(previewLink).toHaveAttribute("href", "http://localhost:3000/play");
    expect(previewLink).toHaveAttribute("target", "_blank");
    expect(previewLink).toHaveAttribute("rel", "noopener noreferrer");
  });

  it("met à jour la valeur des inputs de couleurs quand on modifie le champ texte", async () => {
    const user = userEvent.setup();
    renderPage();

    const textInputs = screen.getAllByRole("textbox");
    expect(textInputs).toHaveLength(5);

    // Ordre affiché : segment, lossSegment, page, bulbs, outline
    expect(textInputs[0]).toHaveValue("#ff0000");
    expect(textInputs[1]).toHaveValue("#ffffff");
    expect(textInputs[2]).toHaveValue("#3d5afe");
    expect(textInputs[3]).toHaveValue("#ffca4f");
    expect(textInputs[4]).toHaveValue("#3d5afe");

    // 2 inputs type="color" visibles (pas de role spécifique => querySelector)
    const colorInputs = document.querySelectorAll<HTMLInputElement>('input[type="color"]');
    expect(colorInputs).toHaveLength(5);
    expect(colorInputs[0].value).toBe("#ff0000");
    expect(colorInputs[1].value).toBe("#ffffff");
    expect(colorInputs[2].value).toBe("#3d5afe");
    expect(colorInputs[3].value).toBe("#ffca4f");
    expect(colorInputs[4].value).toBe("#3d5afe");

    await user.clear(textInputs[0]);
    await user.type(textInputs[0], "#123456");

    expect(textInputs[0]).toHaveValue("#123456");
    expect(colorInputs[0].value).toBe("#123456");
  });

  it("charge les couleurs depuis localStorage (revyu.wheelTheme.v1) au premier rendu si présent", async () => {
    window.localStorage.setItem(
      WHEEL_THEME_STORAGE_KEY,
      JSON.stringify({ wheel: "#112233", segment: "#aabbcc", lossSegment: "#f8fafc", page: "#ddeeff", bulbs: "#010203", outline: "#040506" }),
    );

    renderPage();

    const [segmentText, lossSegmentText, pageText, bulbsText, outlineText] = screen.getAllByRole<HTMLInputElement>("textbox");
    const colorInputs = document.querySelectorAll<HTMLInputElement>('input[type="color"]');
    expect(colorInputs).toHaveLength(5);

    await waitFor(() => {
      expect(segmentText).toHaveValue("#aabbcc");
      expect(lossSegmentText).toHaveValue("#f8fafc");
      expect(pageText).toHaveValue("#ddeeff");
      expect(bulbsText).toHaveValue("#010203");
      expect(outlineText).toHaveValue("#040506");
      expect(colorInputs[0].value).toBe("#aabbcc");
      expect(colorInputs[1].value).toBe("#f8fafc");
      expect(colorInputs[2].value).toBe("#ddeeff");
      expect(colorInputs[3].value).toBe("#010203");
      expect(colorInputs[4].value).toBe("#040506");
    });
  });

  it("supporte l'ancien format (primary/secondary) et utilise wheel comme fallback de page si page est absente", async () => {
    window.localStorage.setItem(WHEEL_THEME_STORAGE_KEY, JSON.stringify({ primary: "#112233", secondary: "#aabbcc" }));

    renderPage();

    const [segmentText, lossSegmentText, pageText] = screen.getAllByRole<HTMLInputElement>("textbox");
    const colorInputs = document.querySelectorAll<HTMLInputElement>('input[type="color"]');
    expect(colorInputs).toHaveLength(5);

    await waitFor(() => {
      expect(segmentText).toHaveValue("#aabbcc");
      expect(lossSegmentText).toHaveValue("#ffffff");
      expect(pageText).toHaveValue("#112233");
      expect(colorInputs[0].value).toBe("#aabbcc");
      expect(colorInputs[1].value).toBe("#ffffff");
      expect(colorInputs[2].value).toBe("#112233");
    });
  });

  it("ignore une valeur invalide dans localStorage (JSON invalide) et conserve les valeurs par défaut", () => {
    window.localStorage.setItem(WHEEL_THEME_STORAGE_KEY, "{not-valid-json");

    renderPage();

    const [segmentText, lossSegmentText, pageText, bulbsText, outlineText] = screen.getAllByRole<HTMLInputElement>("textbox");
    expect(segmentText).toHaveValue("#ff0000");
    expect(lossSegmentText).toHaveValue("#ffffff");
    expect(pageText).toHaveValue("#3d5afe");
    expect(bulbsText).toHaveValue("#ffca4f");
    expect(outlineText).toHaveValue("#3d5afe");
  });

  it("persiste les couleurs dans localStorage lors d'un changement de couleur", async () => {
    const user = userEvent.setup();

    // On initialise un thème pour éviter d'écrire des valeurs par défaut avant le premier changement utilisateur.
    window.localStorage.setItem(
      WHEEL_THEME_STORAGE_KEY,
      JSON.stringify({ wheel: "#112233", segment: "#aabbcc", lossSegment: "#f8fafc", page: "#ddeeff", bulbs: "#010203", outline: "#040506" }),
    );

    renderPage();

    const [segmentText] = screen.getAllByRole<HTMLInputElement>("textbox");
    const colorInputs = document.querySelectorAll<HTMLInputElement>('input[type="color"]');
    expect(colorInputs).toHaveLength(5);
    await waitFor(() => expect(segmentText).toHaveValue("#aabbcc"));

    await user.clear(segmentText);
    await user.type(segmentText, "#123456");

    await waitFor(() => {
      expect(colorInputs[0].value).toBe("#123456");
      expect(window.localStorage.getItem(WHEEL_THEME_STORAGE_KEY)).toBe(
        JSON.stringify({ wheel: "#010203", segment: "#123456", lossSegment: "#f8fafc", page: "#ddeeff", bulbs: "#010203", outline: "#040506" }),
      );
    });
  });

  it("ne persiste pas dans localStorage si la textbox contient une valeur non-hex et conserve la valeur précédente", async () => {
    const user = userEvent.setup();

    // On initialise un thème pour ne pas dépendre des valeurs par défaut.
    const initialTheme = JSON.stringify({
      wheel: "#010203",
      segment: "#aabbcc",
      lossSegment: "#f8fafc",
      page: "#ddeeff",
      bulbs: "#010203",
      outline: "#040506",
    });
    window.localStorage.setItem(WHEEL_THEME_STORAGE_KEY, initialTheme);

    renderPage();

    const [segmentText] = screen.getAllByRole<HTMLInputElement>("textbox");
    const colorInputs = document.querySelectorAll<HTMLInputElement>('input[type="color"]');
    expect(colorInputs).toHaveLength(5);

    await waitFor(() => {
      expect(segmentText).toHaveValue("#aabbcc");
      expect(colorInputs[0].value).toBe("#aabbcc");
      expect(window.localStorage.getItem(WHEEL_THEME_STORAGE_KEY)).toBe(initialTheme);
    });

    const setItemSpy = vi.spyOn(Storage.prototype, "setItem");

    await user.clear(segmentText);
    await user.type(segmentText, "not-a-hex");

    // La textbox suit l'état texte, mais le color picker + localStorage ne doivent pas bouger.
    expect(segmentText).toHaveValue("not-a-hex");
    expect(colorInputs[0].value).toBe("#aabbcc");
    expect(window.localStorage.getItem(WHEEL_THEME_STORAGE_KEY)).toBe(initialTheme);
    expect(setItemSpy).not.toHaveBeenCalled();
  });

  it("normalise une couleur hexadécimale saisie avec des espaces et la persiste sans espaces", async () => {
    const user = userEvent.setup();
    window.localStorage.setItem(
      WHEEL_THEME_STORAGE_KEY,
      JSON.stringify({ wheel: "#112233", segment: "#aabbcc", lossSegment: "#f8fafc", page: "#ddeeff", bulbs: "#010203", outline: "#040506" }),
    );

    renderPage();

    const [segmentText] = screen.getAllByRole<HTMLInputElement>("textbox");
    const colorInputs = document.querySelectorAll<HTMLInputElement>('input[type="color"]');
    expect(colorInputs).toHaveLength(5);
    await waitFor(() => expect(segmentText).toHaveValue("#aabbcc"));

    await user.clear(segmentText);
    await user.type(segmentText, "  #123456  ");

    await waitFor(() => {
      expect(segmentText).toHaveValue("#123456");
      expect(colorInputs[0].value).toBe("#123456");
      expect(window.localStorage.getItem(WHEEL_THEME_STORAGE_KEY)).toBe(
        JSON.stringify({ wheel: "#010203", segment: "#123456", lossSegment: "#f8fafc", page: "#ddeeff", bulbs: "#010203", outline: "#040506" }),
      );
    });
  });

  it("upload un logo, le persiste dans localStorage et affiche un aperçu", async () => {
    const user = userEvent.setup();

    class FileReaderMock {
      public result: string | ArrayBuffer | null = null;
      public onload: ((this: FileReader, ev: ProgressEvent<FileReader>) => unknown) | null = null;

      readAsDataURL() {
        this.result = "data:image/png;base64,AAAA";
        if (this.onload) this.onload.call(this as unknown as FileReader, {} as ProgressEvent<FileReader>);
      }
    }

    vi.stubGlobal("FileReader", FileReaderMock as unknown as typeof FileReader);

    renderPage();

    const input = screen.getByTestId("logo-file-input") as HTMLInputElement;
    const file = new File(["logo"], "logo.png", { type: "image/png" });
    await user.upload(input, file);

    await waitFor(() => {
      expect(window.localStorage.getItem(WHEEL_BRANDING_STORAGE_KEY)).toBe(JSON.stringify({ logoDataUrl: "data:image/png;base64,AAAA" }));
      expect(screen.getByAltText("Logo sélectionné")).toBeInTheDocument();
      // Un logo est affiché dans l'en-tête, et un autre dans le mini aperçu (centre de la roue).
      expect(screen.getAllByAltText("Logo")).toHaveLength(2);
    });
  });

  it("ignore un logo SVG stocké dans localStorage", async () => {
    window.localStorage.setItem(
      WHEEL_BRANDING_STORAGE_KEY,
      JSON.stringify({ logoDataUrl: "data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=" }),
    );

    renderPage();

    await waitFor(() => {
      expect(window.localStorage.getItem(WHEEL_BRANDING_STORAGE_KEY)).toBe(JSON.stringify({ logoDataUrl: null }));
      expect(screen.queryByAltText("Logo")).not.toBeInTheDocument();
    });
  });

  it("ignore un upload de logo SVG", async () => {
    const user = userEvent.setup();
    renderPage();

    const input = screen.getByTestId("logo-file-input") as HTMLInputElement;
    const file = new File(["<svg></svg>"], "logo.svg", { type: "image/svg+xml" });
    await user.upload(input, file);

    await waitFor(() => {
      expect(window.localStorage.getItem(WHEEL_BRANDING_STORAGE_KEY)).toBe(JSON.stringify({ logoDataUrl: null }));
      expect(screen.queryByAltText("Logo sélectionné")).not.toBeInTheDocument();
      expect(screen.queryByAltText("Logo")).not.toBeInTheDocument();
    });
  });

  it("ignore un upload de logo trop volumineux", async () => {
    const user = userEvent.setup();

    class FileReaderMock {
      public result: string | ArrayBuffer | null = null;
      public onload: ((this: FileReader, ev: ProgressEvent<FileReader>) => unknown) | null = null;

      readAsDataURL() {
        this.result = "data:image/png;base64,AAAA";
        if (this.onload) this.onload.call(this as unknown as FileReader, {} as ProgressEvent<FileReader>);
      }
    }

    vi.stubGlobal("FileReader", FileReaderMock as unknown as typeof FileReader);

    renderPage();

    const input = screen.getByTestId("logo-file-input") as HTMLInputElement;
    const file = new File([new Uint8Array(2 * 1024 * 1024 + 1)], "logo.png", { type: "image/png" });
    await user.upload(input, file);

    await waitFor(() => {
      expect(window.localStorage.getItem(WHEEL_BRANDING_STORAGE_KEY)).toBe(JSON.stringify({ logoDataUrl: null }));
      expect(screen.queryByAltText("Logo sélectionné")).not.toBeInTheDocument();
      expect(screen.queryByAltText("Logo")).not.toBeInTheDocument();
    });
  });

  it("lève une erreur si utilisé en dehors du ThemeProvider (useTheme)", () => {
    const consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(() => render(<LoyaltyCustomization />)).toThrow(/ThemeProvider|useTheme/i);
    consoleErrorSpy.mockRestore();
  });
});
