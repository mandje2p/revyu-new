import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const migrationPath = path.resolve(
  process.cwd(),
  "supabase",
  "migrations",
  "20260621153000_save_onboarding_wheel_step_rpc.sql",
);

describe("save onboarding wheel RPC migration", () => {
  it("déclare une RPC sécurisée pour la sauvegarde de la roue pendant l'onboarding", () => {
    const sql = fs.readFileSync(migrationPath, "utf8");

    expect(sql).toContain("create or replace function public.save_onboarding_wheel_step(");
    expect(sql).toContain("security definer");
    expect(sql).toContain("phone_verified_at");
    expect(sql).toContain("onboarding_completed_at");
    expect(sql).toContain("insert into public.prizes");
    expect(sql).toContain("grant execute on function public.save_onboarding_wheel_step(uuid, text, jsonb) to authenticated;");
  });
});
