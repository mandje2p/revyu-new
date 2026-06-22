import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const migrationPath = path.resolve(
  process.cwd(),
  "supabase",
  "migrations",
  "20260622103000_public_spin_redeem_hardening.sql",
);

describe("public spin/redeem hardening migration", () => {
  it("verrouille les RPC admin sur les rôles owner/admin", () => {
    const sql = fs.readFileSync(migrationPath, "utf8");

    expect(sql).toContain("create or replace function public.ensure_default_game(");
    expect(sql).toContain("if not public.is_org_admin(p_org_id) then");
    expect(sql).toContain("create or replace function public.save_onboarding_wheel_step(");
    expect(sql).toContain("if not public.is_org_admin(v_org_id) then");
  });

  it("ajoute une sélection de gain côté serveur avec idempotence et stock atomique", () => {
    const sql = fs.readFileSync(migrationPath, "utf8");

    expect(sql).toContain("create unique index if not exists spins_game_player_uidx");
    expect(sql).toContain("create or replace function public.log_public_spin(");
    expect(sql).toContain("on conflict (game_id, player_id) do nothing");
    expect(sql).toContain("selection_source', 'server'");
    expect(sql).toContain("stock_guarded', true");
    expect(sql).toContain("update public.prizes");
    expect(sql).toContain("quantity = case when quantity is null then null else quantity - 1 end");
  });

  it("introduit une remise transactionnelle", () => {
    const sql = fs.readFileSync(migrationPath, "utf8");

    expect(sql).toContain("create or replace function public.redeem_win_token(");
    expect(sql).toContain("from public.win_redemptions");
    expect(sql).toContain("for update");
    expect(sql).toContain("update public.win_redemptions");
    expect(sql).toContain("update public.wins");
    expect(sql).toContain("status = 'redeemed'");
  });
});
