import React from "react";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { ThemeProvider } from "../contexts/ThemeContext";
import { LanguageProvider } from "../contexts/LanguageContext";
import { GoogleReviews, parseStoredSettings } from "./GoogleReviews";

describe("GoogleReviews", () => {
  it("parseStoredSettings retourne les réglages valides et ignore les payloads invalides", () => {
    expect(
      parseStoredSettings(
        JSON.stringify({
          enabled: true,
          minRating: 5,
          template: "Merci {name}",
        }),
      ),
    ).toEqual({
      enabled: true,
      minRating: 5,
      template: "Merci {name}",
    });

    expect(parseStoredSettings('{"enabled":"yes"}')).toBeNull();
    expect(parseStoredSettings("{not-json")).toBeNull();
  });

  it("affiche la fiche Google Business et recharge les préférences sauvegardées (cas nominal)", async () => {
    window.localStorage.setItem(
      "revyu:autoReplySettings",
      JSON.stringify({
        enabled: true,
        minRating: 5,
        template: "Merci {name}, à bientôt !",
      }),
    );

    render(
      <ThemeProvider>
        <LanguageProvider>
          <GoogleReviews />
        </LanguageProvider>
      </ThemeProvider>,
    );

    expect(screen.getByText("Google Business Profile")).toBeInTheDocument();
    expect(screen.getByDisplayValue("Merci {name}, à bientôt !")).toBeInTheDocument();
    expect(screen.getByText("Connecté")).toBeInTheDocument();
  });
});
