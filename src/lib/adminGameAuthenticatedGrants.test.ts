import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const migrationPath = path.resolve(
  process.cwd(),
  "supabase",
  "migrations",
  "20260621150000_admin_game_authenticated_grants.sql",
);

describe("admin game authenticated grants migration", () => {
  it("accorde les droits CRUD sur les tables admin durcies par la RLS", () => {
    const sql = fs.readFileSync(migrationPath, "utf8");

    expect(sql).toContain("grant select, insert, update, delete on table public.games to authenticated;");
    expect(sql).toContain("grant select, insert, update, delete on table public.configs to authenticated;");
    expect(sql).toContain("grant select, insert, update, delete on table public.prizes to authenticated;");
    expect(sql).toContain("grant select, insert, update, delete on table public.actions to authenticated;");
  });
});
