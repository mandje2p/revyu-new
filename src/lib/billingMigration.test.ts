import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const migrationPath = path.resolve(
  process.cwd(),
  "supabase",
  "migrations",
  "20260625120000_org_billing_subscriptions.sql",
);

describe("org_billing_subscriptions migration", () => {
  it("protège la lecture par membership d'organisation et maintient updated_at", () => {
    const sql = fs.readFileSync(migrationPath, "utf8");

    expect(sql).toContain("create table if not exists public.org_billing_subscriptions");
    expect(sql).toContain("alter table public.org_billing_subscriptions enable row level security;");
    expect(sql).toContain("using (public.is_org_member(org_id));");
    expect(sql).toContain("create or replace function public.set_org_billing_subscriptions_updated_at()");
    expect(sql).toContain("create trigger set_org_billing_subscriptions_updated_at");
  });
});
