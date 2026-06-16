import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { isSupabaseConfigured, supabase } from "../lib/supabaseClient";

type RedeemState =
  | { status: "idle" | "loading" }
  | { status: "success"; prizeLabel: string | null; redeemedAt: string }
  | { status: "error"; message: string };

export const Redeem = (): JSX.Element => {
  const [params] = useSearchParams();
  const token = useMemo(() => params.get("token")?.trim() ?? "", [params]);
  const [state, setState] = useState<RedeemState>({ status: "idle" });

  useEffect(() => {
    if (!token) {
      setState({ status: "error", message: "QR code invalide : token manquant." });
      return;
    }
    if (!isSupabaseConfigured || !supabase) {
      setState({ status: "error", message: "Application non configurée (Supabase)." });
      return;
    }

    setState({ status: "loading" });
    supabase.functions
      .invoke("redeem", { body: { token } })
      .then(({ data, error }) => {
        if (error) {
          const message = error.message || "Impossible de valider ce QR code.";
          setState({ status: "error", message });
          return;
        }
        if (!data || data.ok !== true || typeof data.redeemedAt !== "string") {
          setState({ status: "error", message: "Réponse invalide." });
          return;
        }
        setState({
          status: "success",
          prizeLabel: typeof data.prizeLabel === "string" ? data.prizeLabel : null,
          redeemedAt: data.redeemedAt,
        });
      })
      .catch(() => {
        setState({ status: "error", message: "Impossible de valider ce QR code." });
      });
  }, [token]);

  if (state.status === "loading" || state.status === "idle") {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f7f7fb] px-4">
        <div className="w-full max-w-md rounded-2xl bg-white border border-gray-200 p-6 text-center">
          <div className="text-[16px] font-semibold text-[#2d2d2d]">Validation en cours…</div>
          <p className="text-[12px] text-[#6b7280] mt-2">Veuillez patienter.</p>
        </div>
      </div>
    );
  }

  if (state.status === "error") {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f7f7fb] px-4">
        <div className="w-full max-w-md rounded-2xl bg-white border border-gray-200 p-6 text-center">
          <div className="text-[16px] font-semibold text-[#2d2d2d]">Remise impossible</div>
          <p className="text-[12px] text-[#6b7280] mt-2">{state.message}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#f7f7fb] px-4">
      <div className="w-full max-w-md rounded-2xl bg-white border border-gray-200 p-6 text-center">
        <div className="text-[16px] font-semibold text-[#2d2d2d]">Gain remis</div>
        <p className="text-[12px] text-[#6b7280] mt-2">
          {state.prizeLabel ? `Lot : ${state.prizeLabel}` : "Lot validé."}
        </p>
      </div>
    </div>
  );
};

