import React from "react";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { MemoryRouter } from "react-router-dom";

import { LanguageProvider } from "../contexts/LanguageContext";
import { SELECTED_GAME_ID_KEY } from "../lib/adminGame";
import Business from "./Business";

const mocks = vi.hoisted(() => {
  const saveOrgBusinessConfigsForOrg = vi.fn(async () => true);
  const loadOrgBusinessConfigsForOrg = vi.fn(async () => null);
  const maybeSingle = vi.fn(async () => ({ data: { org_id: "org-1" }, error: null }));
  const eq = vi.fn(() => ({ maybeSingle }));
  const select = vi.fn(() => ({ eq }));
  const from = vi.fn(() => ({ select }));
  return { saveOrgBusinessConfigsForOrg, loadOrgBusinessConfigsForOrg, from };
});

vi.mock("../lib/orgConfigs", async () => {
  const actual = await vi.importActual<typeof import("../lib/orgConfigs")>("../lib/orgConfigs");
  return {
    ...actual,
    loadOrgBusinessConfigsForOrg: mocks.loadOrgBusinessConfigsForOrg,
    saveOrgBusinessConfigsForOrg: mocks.saveOrgBusinessConfigsForOrg,
  };
});

vi.mock("../lib/supabaseClient", () => ({
  isSupabaseConfigured: true,
  supabase: {
    from: mocks.from,
  },
}));

describe("Business (persistance orgConfigs)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
  });

  afterEach(() => {
    window.localStorage.clear();
  });

  it("persiste les champs requis dans la table configs via la clé orgConfigs", async () => {
    const user = userEvent.setup();
    window.localStorage.setItem(SELECTED_GAME_ID_KEY, "game-1");

    render(
      <LanguageProvider>
        <MemoryRouter>
          <Business />
        </MemoryRouter>
      </LanguageProvider>,
    );

    await waitFor(() => expect(mocks.from).toHaveBeenCalledWith("games"));

    await user.click(screen.getByRole("button", { name: "Modifier" }));
    await user.click(screen.getByRole("button", { name: "Sauvegarder" }));

    await waitFor(() =>
      expect(mocks.saveOrgBusinessConfigsForOrg).toHaveBeenCalledWith(expect.anything(), {
        orgId: "org-1",
        gameId: "game-1",
        configs: expect.objectContaining({
          name: expect.any(String),
          address: expect.any(String),
          phone: expect.any(String),
          defaultLanguage: expect.any(String),
          placeId: expect.any(String),
        }),
      }),
    );
  });
});
