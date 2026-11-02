"use client";

import Image from "next/image";
import { useParams } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { DesignedPass } from "@/components/sites/dashboard/designed-pass";
import { PassCard } from "@/components/sites/dashboard/pass-preview";
import { programRule, type PassDesign, type ProgramType } from "@/components/sites/dashboard/store";
import { withBase } from "@/lib/base-path";
import { apiUrl } from "@/lib/api";

const inputCls = "h-[46px] w-full rounded-[14px] bg-panel px-[13px] text-[15px] outline-none focus:ring-2 focus:ring-bordeaux/40";

type PublicProgram = {
  name: string;
  type: ProgramType;
  stampsGoal: number;
  description: string;
  hours: string;
  status: "Actif" | "En pause";
  design: PassDesign | null;
};
type Card = { firstName: string; name: string; code: string; id?: string; walletToken?: string };

// Public page a customer lands on from the QR code / share link. Signing up
// saves them on the shop's Mac, so they appear in the dashboard; this phone
// only remembers its own card code to show it again.
export default function JoinPage() {
  const { passId } = useParams<{ passId: string }>();
  const [state, setState] = useState<"loading" | "missing" | "error" | "ready">("loading");
  const [program, setProgram] = useState<PublicProgram | null>(null);
  const [businessName, setBusinessName] = useState<string | null>(null);
  const [appleWallet, setAppleWallet] = useState(false);
  const [f, setF] = useState({ firstName: "", lastName: "", email: "" });
  const [me, setMe] = useState<Card | null>(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const savedKey = `nina-carte-${passId}`;

  useEffect(() => {
    try {
      const saved = localStorage.getItem(savedKey);
      if (saved) setMe(JSON.parse(saved) as Card);
    } catch {
      // No storage: the customer just signs up again.
    }
    fetch(apiUrl(`/public/programme/${encodeURIComponent(passId)}`))
      .then(async (res) => {
        if (res.status === 404) return setState("missing");
        if (!res.ok) return setState("error");
        const body = (await res.json()) as { program: PublicProgram; businessName: string | null; appleWallet?: boolean };
        setProgram(body.program);
        setBusinessName(body.businessName);
        setAppleWallet(Boolean(body.appleWallet));
        setState("ready");
      })
      .catch(() => setState("error"));
  }, [passId, savedKey]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setSending(true);
    setError("");
    try {
      const res = await fetch(apiUrl(`/public/rejoindre/${encodeURIComponent(passId)}`), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(f),
      });
      const body = (await res.json()) as { member?: Card; error?: string };
      if (!res.ok || !body.member) throw new Error(body.error ?? "Inscription impossible pour le moment.");
      setMe(body.member);
      try {
        localStorage.setItem(savedKey, JSON.stringify(body.member));
      } catch {
        // Not remembered on this phone; the card is still saved by the shop.
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Inscription impossible pour le moment.");
    } finally {
      setSending(false);
    }
  };

  const shop = businessName ?? "Mon commerce";

  return (
    <main className="flex min-h-screen flex-col items-center bg-cream px-[16px] py-[32px] text-ink">
      <div className="mb-[24px] flex h-[54px] items-center rounded-[22.4px] bg-bordeaux px-[14px]">
        <Image src={withBase("/sites/ninaapp/nina-fidelite-logo.png")} alt="Nina Fidélité" width={1578} height={360} priority className="h-[34px] w-auto" />
      </div>
      {state === "loading" ? null : state === "missing" ? (
        <p className="mt-[40px] text-[14px] text-ink/60">Cette carte de fidélité n’existe pas ou plus.</p>
      ) : state === "error" || !program ? (
        <p className="mt-[40px] text-[14px] text-ink/60">Le service est momentanément indisponible. Réessayez dans un instant.</p>
      ) : (
        <div className="flex w-full max-w-[360px] flex-col items-center text-center">
          <p className="text-[12px] font-bold tracking-[0.12em] text-ink/50 uppercase">{businessName ?? "Carte de fidélité"}</p>
          <h1 className="mt-[4px] font-heading text-[30px] leading-[34px]">{me ? `Bienvenue, ${me.firstName} !` : program.name}</h1>
          <p className="mt-[6px] text-[14px] text-ink/60">
            {me ? "Votre carte est prête. Donnez votre code au comptoir à chaque passage." : program.description || programRule(program)}
          </p>

          {program.design ? (
            <DesignedPass
              className="mt-[20px] w-[280px]"
              view="ios26"
              c={{ name: program.name, type: program.type, goal: program.stampsGoal, businessName: shop, design: program.design, qrValue: me?.code, memberName: me?.firstName }}
            />
          ) : (
            <PassCard className="mt-[20px] w-[280px]" goal={program.stampsGoal} businessName={shop} filled={0} memberName={me ? me.firstName : "Vous"} qrValue={me?.code} />
          )}

          {me ? (
            <div className="mt-[16px] rounded-[16px] bg-panel px-[18px] py-[12px]">
              <p className="text-[11px] font-bold tracking-[0.12em] text-ink/50 uppercase">Votre code carte</p>
              <p className="font-mono text-[24px] tracking-[0.1em]">{me.code}</p>
            </div>
          ) : null}

          {me && appleWallet && me.id && me.walletToken ? (
            <a
              href={apiUrl(`/public/wallet/${encodeURIComponent(me.id)}?t=${me.walletToken}`)}
              className="mt-[16px] flex h-[50px] items-center gap-[10px] rounded-[12px] bg-black px-[18px] text-white"
            >
              <svg viewBox="0 0 24 24" className="size-[26px]" aria-hidden="true">
                <rect x="2" y="4" width="20" height="16" rx="4" fill="#fff" />
                <rect x="4" y="6" width="16" height="3" rx="1" fill="#2fb5e8" />
                <rect x="4" y="9" width="16" height="3" rx="1" fill="#fbbc05" />
                <rect x="4" y="12" width="16" height="3" rx="1" fill="#e94b3c" />
              </svg>
              <span className="text-left leading-[16px]">
                <span className="block text-[11px]">Ajouter à</span>
                <span className="block text-[17px] font-semibold">Apple Wallet</span>
              </span>
            </a>
          ) : null}

          {me ? null : program.status === "En pause" ? (
            <p className="mt-[18px] text-[13.5px] font-semibold text-bordeaux">Les inscriptions sont en pause pour le moment.</p>
          ) : (
            <form onSubmit={submit} className="mt-[20px] w-full space-y-[8px] text-left">
              <p className="text-center font-semibold">Recevez votre carte en 10 secondes</p>
              <div className="grid grid-cols-2 gap-[8px]">
                <input required maxLength={40} placeholder="Prénom" className={inputCls} value={f.firstName} onChange={(e) => setF({ ...f, firstName: e.target.value })} />
                <input required maxLength={40} placeholder="Nom" className={inputCls} value={f.lastName} onChange={(e) => setF({ ...f, lastName: e.target.value })} />
              </div>
              <input type="email" maxLength={120} placeholder="E-mail (facultatif)" className={inputCls} value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
              <button disabled={sending} className="h-[48px] w-full rounded-[14px] bg-bordeaux text-[15px] font-semibold text-cream hover:bg-bordeaux/90 disabled:opacity-60">
                {sending ? "Inscription…" : "Obtenir ma carte"}
              </button>
              {error && <p className="text-center text-[12.5px] font-semibold text-bordeaux">{error}</p>}
              <p className="text-center text-[11.5px] text-ink/50">L’ajout à Apple Wallet / Google Wallet arrivera bientôt.</p>
            </form>
          )}
        </div>
      )}
    </main>
  );
}
