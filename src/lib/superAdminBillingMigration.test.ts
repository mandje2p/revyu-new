import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const migrationPath = path.resolve(
  process.cwd(),
  "supabase",
  "migrations",
  "20260625150000_super_admin_dashboard_billing_status.sql",
);

describe("super_admin_dashboard billing migration", () => {
  it("étend la RPC avec les colonnes de billing synchronisées", () => {
    const sql = fs.readFileSync(migrationPath, "utf8");

    expect(sql).toContain("drop function if exists public.super_admin_dashboard_accounts();");
    expect(sql).toContain("billing_plan_name text");
    expect(sql).toContain("billing_subscription_status text");
    expect(sql).toContain("left join public.org_billing_subscriptions obs");
    expect(sql).toContain("grant execute on function public.super_admin_dashboard_accounts() to authenticated;");
  });
});
