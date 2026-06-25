import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const migrationPath = path.resolve(
  process.cwd(),
  "supabase",
  "migrations",
  "20260624232000_super_admin_is_org_admin_bypass.sql",
);

describe("super admin is_org_admin corrective migration", () => {
  it("autorise explicitement le super-admin dans is_org_admin", () => {
    const sql = fs.readFileSync(migrationPath, "utf8");

    expect(sql).toContain("create or replace function public.is_org_admin(p_org_id uuid)");
    expect(sql).toContain("select public.is_super_admin()");
    expect(sql).toContain("and m.role in ('owner', 'admin')");
  });
});
