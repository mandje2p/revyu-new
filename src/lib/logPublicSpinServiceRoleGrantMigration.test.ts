import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const migrationPath = path.resolve(
  process.cwd(),
  "supabase",
  "migrations",
  "20260623120000_log_public_spin_service_role_grant.sql",
);

describe("log_public_spin service_role corrective migration", () => {
  it("réserve l'exécution du RPC au seul rôle service_role", () => {
    const sql = fs.readFileSync(migrationPath, "utf8");

    expect(sql).toContain("revoke all on function public.log_public_spin(uuid, text, text, text, text, jsonb, boolean, jsonb) from public;");
    expect(sql).toContain("revoke all on function public.log_public_spin(uuid, text, text, text, text, jsonb, boolean, jsonb) from anon;");
    expect(sql).toContain("revoke all on function public.log_public_spin(uuid, text, text, text, text, jsonb, boolean, jsonb) from authenticated;");
    expect(sql).toContain("grant execute on function public.log_public_spin(uuid, text, text, text, text, jsonb, boolean, jsonb) to service_role;");
  });
});
