import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const migrationPath = path.resolve(
  process.cwd(),
  "supabase",
  "migrations",
  "20260624101000_log_public_spin_variable_conflict_use_column.sql",
);

describe("log_public_spin variable_conflict corrective migration", () => {
  it("définit variable_conflict=use_column sur le RPC via directive #variable_conflict", () => {
    const sql = fs.readFileSync(migrationPath, "utf8");

    expect(sql).toContain(
      "create or replace function public.log_public_spin(",
    );
    expect(sql).toContain("#variable_conflict use_column");
  });
});
