import { describe, expect, it } from "vitest";
import { resolveLogSpinRpcFailure, resolveRedeemRpcFailure, shouldSelectWinServerSide } from "./hardening";

describe("supabase/functions/_shared/hardening", () => {
  it("shouldSelectWinServerSide active la sélection backend quand le client l’exige", () => {
    expect(shouldSelectWinServerSide({ serverSelect: true })).toBe(true);
    expect(shouldSelectWinServerSide({})).toBe(true);
    expect(shouldSelectWinServerSide({ win: true })).toBe(false);
    expect(shouldSelectWinServerSide(null)).toBe(false);
  });

  it("resolveLogSpinRpcFailure mappe les conflits email et les jeux absents", () => {
    expect(resolveLogSpinRpcFailure({ code: "23505", message: "Cet email a déjà été utilisé." })).toEqual({
      status: 409,
      error: "Cet email a déjà été utilisé.",
    });
    expect(resolveLogSpinRpcFailure({ code: "P0002", message: "Game not found" })).toEqual({
      status: 404,
      error: "Game not found",
    });
    expect(resolveLogSpinRpcFailure({ code: "500", message: "Unexpected failure" })).toBeNull();
  });

  it("resolveRedeemRpcFailure mappe les erreurs publiques de remise", () => {
    expect(resolveRedeemRpcFailure({ code: "42501", message: "Member authentication required to redeem this token" })).toEqual({
      status: 401,
      error: "Member authentication required to redeem this token",
    });
    expect(resolveRedeemRpcFailure({ code: "P0002", message: "Redemption not found" })).toEqual({
      status: 404,
      error: "Redemption not found",
    });
    expect(resolveRedeemRpcFailure({ code: "500", message: "Unexpected failure" })).toBeNull();
  });
});
