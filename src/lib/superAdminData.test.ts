import { describe, expect, it } from "vitest";

import {
  mergeSuperAdminAccounts,
  parseProspectCsv,
  summarizeCsvImport,
  type ProspectImportRow,
} from "./superAdminData";

const sampleAccounts = [
  {
    account_id: "user-1",
    email: "lead@revyu.co",
    full_name: "Lead Auth",
    phone: null,
    role: "user",
    created_at: "2026-06-24T10:00:00.000Z",
    last_sign_in_at: null,
    phone_verified_at: null,
    onboarding_completed_at: null,
    org_id: null,
    org_name: null,
    org_created_at: null,
    membership_role: null,
    membership_created_at: null,
    primary_game_id: null,
    primary_game_name: null,
    players_count: 0,
    spins_count: 0,
    account_kind: "prospect" as const,
    lifecycle_stage: "prospect" as const,
  },
];

describe("superAdminData", () => {
  it("parse un CSV prospects avec dédoublonnage email et séparateur ';'", () => {
    const rows = parseProspectCsv(
      [
        "email;full_name;phone;company;notes",
        "lead@revyu.co;Lead One;+33600000001;Revyu;Premier contact",
        "LEAD@REVYU.CO;;+33600000002;;Note finale",
      ].join("\n"),
    );

    expect(rows).toEqual([
      {
        email: "lead@revyu.co",
        full_name: "Lead One",
        phone: "+33600000002",
        company: "Revyu",
        notes: "Note finale",
        merged_user_id: null,
      },
    ]);
  });

  it("rejette un CSV sans colonne email", () => {
    expect(() => parseProspectCsv("full_name,phone\nLead,+336")).toThrow("colonne email");
  });

  it("fusionne les comptes auth avec les imports prospects", () => {
    const imports: ProspectImportRow[] = [
      {
        id: "import-1",
        email: "lead@revyu.co",
        full_name: "Lead CRM",
        phone: "+33612345678",
        company: "Revyu SAS",
        notes: "Chaud",
        contacted: false,
        merged_user_id: "user-1",
        created_at: "2026-06-25T10:00:00.000Z",
        updated_at: "2026-06-25T10:00:00.000Z",
      },
      {
        id: "import-2",
        email: "new@prospect.co",
        full_name: "New Prospect",
        phone: null,
        company: "Future Corp",
        notes: null,
        contacted: false,
        merged_user_id: null,
        created_at: "2026-06-26T10:00:00.000Z",
        updated_at: "2026-06-26T10:00:00.000Z",
      },
    ];

    const rows = mergeSuperAdminAccounts(sampleAccounts, imports);

    expect(rows).toHaveLength(2);
    const mergedRow = rows.find((row) => row.account_id === "user-1");
    const importedOnlyRow = rows.find((row) => row.account_id === "import-2");

    expect(mergedRow).toMatchObject({
      account_id: "user-1",
      source: "merged",
      prospect_import_id: "import-1",
      company: "Revyu SAS",
      notes: "Chaud",
      phone: "+33612345678",
    });
    expect(importedOnlyRow).toMatchObject({
      account_id: "import-2",
      source: "import_only",
      account_kind: "prospect",
      company: "Future Corp",
    });
  });

  it("résume correctement un import CSV face aux données existantes", () => {
    const summary = summarizeCsvImport(
      [
        { email: "lead@revyu.co", full_name: "Lead", phone: null, company: null, notes: null },
        { email: "new@prospect.co", full_name: "New", phone: null, company: null, notes: null },
      ],
      [
        {
          id: "import-1",
          email: "lead@revyu.co",
          full_name: "Lead",
          phone: null,
          company: null,
          notes: null,
          contacted: false,
          merged_user_id: "user-1",
          created_at: null,
          updated_at: null,
        },
      ],
      sampleAccounts,
    );

    expect(summary).toEqual({
      totalRows: 2,
      newImports: 1,
      updates: 1,
      matchedExistingAccounts: 1,
    });
  });
});
