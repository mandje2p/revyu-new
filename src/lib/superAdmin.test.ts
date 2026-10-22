import { describe, expect, it, vi } from "vitest";

import {
  SUPER_ADMIN_EMAIL,
  beginSuperAdminImpersonation,
  clearSuperAdminImpersonation,
  getSuperAdminImpersonatedOrgId,
  isSuperAdminEmail,
  loadProspectImports,
  mergeProspectImports,
  readSuperAdminImpersonation,
  updateProspectImport,
  updateSuperAdminAccount,
} from "./superAdmin";

describe("superAdmin helpers", () => {
  it("reconnaît uniquement l'email super-admin autorisé", () => {
    expect(isSuperAdminEmail(SUPER_ADMIN_EMAIL)).toBe(true);
    expect(isSuperAdminEmail("PAUL@NINAAPP.CO")).toBe(true);
    expect(isSuperAdminEmail("paul@revyu.co")).toBe(false);
    expect(isSuperAdminEmail("alice@example.com")).toBe(false);
  });

  it("active une impersonation et synchronise le contexte org/jeu", () => {
    const context = beginSuperAdminImpersonation(window.localStorage, {
      account_id: "user-1",
      email: "client@revyu.co",
      account_kind: "saas_user",
      org_id: "org-1",
      org_name: "Org 1",
      primary_game_id: "game-1",
      primary_game_name: "Mon jeu",
    });

    expect(context.orgId).toBe("org-1");
    expect(context.gameId).toBe("game-1");
    expect(getSuperAdminImpersonatedOrgId(window.localStorage)).toBe("org-1");
    expect(readSuperAdminImpersonation(window.localStorage)).toMatchObject({
      accountId: "user-1",
      orgId: "org-1",
      gameId: "game-1",
      orgName: "Org 1",
    });
    expect(window.localStorage.getItem("revyu.games.selectedId")).toBe("game-1");
    expect(window.localStorage.getItem("revyu.currentOrgId")).toBe("org-1");
  });

  it("refuse une impersonation sans organisation ni jeu", () => {
    expect(() =>
      beginSuperAdminImpersonation(window.localStorage, {
        account_id: "user-2",
        email: "prospect@revyu.co",
        account_kind: "prospect",
        org_id: null,
        org_name: null,
        primary_game_id: null,
        primary_game_name: null,
      }),
    ).toThrow("Impossible d’ouvrir une impersonation");
  });

  it("nettoie l'impersonation et le bootstrap de jeu courant", () => {
    beginSuperAdminImpersonation(window.localStorage, {
      account_id: "user-3",
      email: "client@revyu.co",
      account_kind: "saas_user",
      org_id: "org-3",
      org_name: "Org 3",
      primary_game_id: "game-3",
      primary_game_name: "Game 3",
    });

    clearSuperAdminImpersonation(window.localStorage);

    expect(readSuperAdminImpersonation(window.localStorage)).toBeNull();
    expect(window.localStorage.getItem("revyu.games.selectedId")).toBeNull();
    expect(window.localStorage.getItem("revyu.currentOrgId")).toBeNull();
  });

  it("charge les imports prospects depuis Supabase", async () => {
    const order = vi.fn().mockResolvedValue({
      data: [{ id: "import-1", email: "lead@revyu.co" }],
      error: null,
    });
    const select = vi.fn(() => ({ order }));
    const client = {
      from: vi.fn(() => ({ select })),
    } as any;

    const rows = await loadProspectImports(client);

    expect(client.from).toHaveBeenCalledWith("prospect_imports");
    expect(select).toHaveBeenCalledWith("id, email, full_name, phone, company, notes, merged_user_id, created_at, updated_at");
    expect(rows).toEqual([{ id: "import-1", email: "lead@revyu.co" }]);
  });

  it("fusionne un lot CSV via la RPC sécurisée", async () => {
    const rpc = vi.fn().mockResolvedValue({ data: 2, error: null });
    const client = { rpc } as any;

    const count = await mergeProspectImports(client, [
      {
        email: "lead@revyu.co",
        full_name: "Lead",
        phone: "+33612345678",
        company: "Revyu",
        notes: "Chaud",
        merged_user_id: "user-1",
      },
    ]);

    expect(count).toBe(2);
    expect(rpc).toHaveBeenCalledWith("upsert_prospect_imports", {
      p_rows: [
        {
          email: "lead@revyu.co",
          full_name: "Lead",
          phone: "+33612345678",
          company: "Revyu",
          notes: "Chaud",
          merged_user_id: "user-1",
        },
      ],
    });
  });

  it("met à jour un compte auth via la RPC super-admin", async () => {
    const rpc = vi.fn().mockResolvedValue({ error: null });
    const client = { rpc } as any;

    await updateSuperAdminAccount(client, {
      accountId: "user-1",
      fullName: "Alice",
      phone: "+33611111111",
      role: "admin",
      orgId: "org-1",
      orgName: "Org Revyu",
    });

    expect(rpc).toHaveBeenCalledWith("super_admin_update_account", {
      p_account_id: "user-1",
      p_full_name: "Alice",
      p_phone: "+33611111111",
      p_role: "admin",
      p_org_id: "org-1",
      p_org_name: "Org Revyu",
    });
  });

  it("met à jour un prospect importé via la table dédiée", async () => {
    const eq = vi.fn().mockResolvedValue({ error: null });
    const update = vi.fn(() => ({ eq }));
    const client = {
      from: vi.fn(() => ({ update })),
    } as any;

    await updateProspectImport(client, "import-1", {
      company: "Revyu",
      notes: "Lead chaud",
      merged_user_id: "user-1",
    });

    expect(client.from).toHaveBeenCalledWith("prospect_imports");
    expect(update).toHaveBeenCalledWith({
      company: "Revyu",
      notes: "Lead chaud",
      merged_user_id: "user-1",
    });
    expect(eq).toHaveBeenCalledWith("id", "import-1");
  });
});
