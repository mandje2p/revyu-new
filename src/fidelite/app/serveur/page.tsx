"use client";

import Image from "next/image";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Gift, LogOut, Plus, Search } from "lucide-react";
import { CameraScanner } from "@/components/sites/dashboard/camera-scanner";
import { apiUrl } from "@/lib/api";
import { withBase } from "@/lib/base-path";
import { parseEuros } from "@/lib/purchases";
import { cn } from "@/lib/utils";

// Scanner of a waiter, opened by their personal QR code (/serveur#code=…). It only talks to
// /api/fidelite/serveur/*: no Nina session, no dashboard data, no customer e-mails.

const TOKEN_KEY = "fideliteStaffToken";

type Base = { id: string; name: string; code: string; programName: string; paused: boolean; vip: boolean };
type Card = Base &
  (
    | { type: "Tampons"; card: { stamps: number; goal: number; full: boolean; rewards: number } }
    | { type: "Cashback"; balance: number; balanceText: string }
    | { type: "Points"; balance: number; balanceText: string; gifts: { id: string; name: string; cost: number; available: boolean }[] }
    | { type: "Réduction"; rate: number; reason: string; vouchers: number[] }
  );
type Action = { kind: "stamp" | "reward" } | { kind: "purchase" | "spend"; amount: number } | { kind: "discount"; amount: number; useVoucher?: boolean } | { kind: "gift"; rewardId: string };

const stored = () => {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
};
const store = (token: string | null) => {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    // Private mode: the session lasts as long as the page.
  }
};

const send = (path: string, token: string | null, body?: unknown) =>
  fetch(apiUrl(`/serveur/${path}`), {
    method: body === undefined ? "GET" : "POST",
    cache: "no-store",
    headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(body === undefined ? {} : { "content-type": "application/json" }) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

export default function StaffScannerPage() {
  const [token, setToken] = useState<string | null>(null);
  const [me, setMe] = useState<{ name: string; business: string } | null>(null);
  const [status, setStatus] = useState<"loading" | "out" | "ready">("loading");
  const [error, setError] = useState("");
  const started = useRef(false);

  useEffect(() => {
    // A code only works once: React's double effect in development must not send it twice.
    if (started.current) return;
    started.current = true;
    void (async () => {
      const code = new URLSearchParams(window.location.hash.slice(1)).get("code");
      let current = stored();
      if (code) {
        // The code must not stay in the address bar or the history.
        window.history.replaceState(null, "", window.location.pathname);
        const res = await send("connexion", null, { code }).catch(() => null);
        if (res?.ok) {
          current = ((await res.json()) as { token: string }).token;
          store(current);
        } else {
          setError(res ? ((await res.json().catch(() => ({}))) as { error?: string }).error ?? "Connexion impossible." : "Serveur injoignable. Vérifiez la connexion.");
        }
      }
      if (!current) return setStatus("out");
      const res = await send("moi", current).catch(() => null);
      if (res?.status === 401) store(null);
      if (!res?.ok) {
        if (res?.status === 402) setError("L’accès de ce commerce est suspendu.");
        return setStatus("out");
      }
      setToken(current);
      setMe((await res.json()) as { name: string; business: string });
      setStatus("ready");
    })();
  }, []);

  const signOut = async () => {
    await send("deconnexion", token, {}).catch(() => undefined);
    store(null);
    setToken(null);
    setMe(null);
    setStatus("out");
  };

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[460px] flex-col bg-cream px-[16px] py-[20px] pb-[96px] text-ink">
      <header className="mb-[18px] flex items-center justify-between gap-[12px]">
        <span className="flex h-[48px] shrink-0 items-center rounded-[18px] bg-bordeaux px-[12px]">
          <Image src={withBase("/sites/ninaapp/nina-logo-light.png")} alt="Nina" width={349} height={132} priority className="h-[32px] w-auto" />
        </span>
        {me && (
          <div className="flex min-w-0 items-center gap-[8px]">
            <p className="min-w-0 text-right text-[13px] leading-[16px]">
              <span className="block truncate font-semibold">{me.name}</span>
              <span className="block truncate text-ink/60">{me.business}</span>
            </p>
            <button onClick={() => void signOut()} aria-label="Se déconnecter" className="flex size-[44px] shrink-0 items-center justify-center rounded-full bg-panel">
              <LogOut className="size-[18px]" />
            </button>
          </div>
        )}
      </header>

      {status === "ready" && token ? (
        <Scanner token={token} onLost={() => void signOut()} />
      ) : status === "out" ? (
        <section className="m-auto max-w-[320px] text-center">
          <h1 className="font-heading text-[28px] leading-[32px]">Accès serveur</h1>
          <p className="mt-[8px] text-[15px] text-ink/70">{error || "Demandez à votre responsable votre QR code personnel, puis scannez-le."}</p>
        </section>
      ) : null}
    </main>
  );
}

function Scanner({ token, onLost }: { token: string; onLost: () => void }) {
  const [code, setCode] = useState("");
  const [card, setCard] = useState<Card | null>(null);
  const [problem, setProblem] = useState("");
  const [toast, setToast] = useState("");
  const [busy, setBusy] = useState(false);
  const panel = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(""), 3500);
    return () => clearTimeout(id);
  }, [toast]);

  const find = async (value: string) => {
    setProblem("");
    const res = await send("client", token, { code: value }).catch(() => null);
    if (res?.status === 401) return onLost();
    if (!res?.ok) {
      setCard(null);
      return setProblem(res ? ((await res.json().catch(() => ({}))) as { error?: string }).error ?? "Recherche impossible." : "Serveur injoignable.");
    }
    setCard(((await res.json()) as { card: Card }).card);
  };

  const scanned = (value: string) => {
    const text = value.trim().toUpperCase();
    setCode(text);
    void find(text);
  };

  const act = async (action: Action) => {
    if (!card || busy) return false;
    setBusy(true);
    try {
      const res = await send("action", token, { memberId: card.id, action }).catch(() => null);
      if (res?.status === 401) {
        onLost();
        return false;
      }
      const body = (res ? await res.json().catch(() => ({})) : {}) as { error?: string; message?: string; card?: Card };
      if (!res?.ok) {
        setToast(body.error ?? "Enregistrement impossible.");
        return false;
      }
      if (body.card) setCard(body.card);
      setToast(body.message ?? "Enregistré");
      return true;
    } finally {
      setBusy(false);
    }
  };

  const lookup = (e: FormEvent) => {
    e.preventDefault();
    void find(code);
  };

  return (
    <>
      <CameraScanner onCode={scanned} />

      <form onSubmit={lookup} className="mt-[12px] rounded-[20px] bg-panel p-[14px]">
        <p className="font-heading text-[22px]">Ou tapez le code</p>
        <p className="mb-[10px] text-[13px] text-ink/60">Inscrit sous le QR code de la carte du client.</p>
        <div className="flex gap-[8px]">
          <input
            value={code}
            onChange={(e) => {
              setCode(e.target.value.toUpperCase());
              setProblem("");
            }}
            placeholder="Ex. CM-1234"
            autoCapitalize="characters"
            className="h-[48px] min-w-0 flex-1 rounded-[14px] bg-card2 px-[12px] font-mono text-[18px] tracking-[0.08em] outline-none focus:ring-2 focus:ring-bordeaux/40"
          />
          <button className="flex h-[48px] items-center gap-[6px] rounded-[14px] bg-bordeaux px-[16px] font-semibold text-cream">
            <Search className="size-[17px]" /> Trouver
          </button>
        </div>
        {problem && <p className="mt-[8px] text-[13px] font-semibold text-bordeaux">{problem}</p>}
      </form>

      {card && (
        <section ref={panel} className="mt-[16px] rounded-[20px] bg-panel p-[14px]">
          <p className="font-heading text-[22px]">{card.name}</p>
          <p className="text-[13px] text-ink/60">
            {card.programName}
            {card.vip ? " · VIP" : ""}
          </p>
          {card.paused ? <p className="mt-[10px] text-[14px] font-semibold text-bordeaux">Ce programme est en pause.</p> : <Actions card={card} busy={busy} act={act} />}
        </section>
      )}

      {toast && (
        <div role="status" className="fixed inset-x-[16px] bottom-[20px] mx-auto w-fit max-w-[420px] rounded-[14px] bg-ink px-[16px] py-[10px] text-center text-[14px] font-semibold text-cream shadow-lg">
          {toast}
        </div>
      )}
    </>
  );
}

const primary = "flex h-[54px] items-center justify-center gap-[6px] rounded-[16px] bg-bordeaux text-[15px] font-semibold text-cream disabled:opacity-40";
const secondary = "flex h-[54px] items-center justify-center gap-[6px] rounded-[16px] bg-gold text-[15px] font-semibold text-ink disabled:bg-ink/15 disabled:text-ink/45";

function Actions({ card, busy, act }: { card: Card; busy: boolean; act: (a: Action) => Promise<boolean> }) {
  if (card.type === "Tampons") {
    const { stamps, goal, full } = card.card;
    return (
      <>
        <p className="mt-[4px] text-[13px] text-ink/60">
          {stamps} / {goal} tampons
        </p>
        <div className="my-[12px] flex gap-[4px]">
          {Array.from({ length: Math.min(goal, 20) }).map((_, i) => (
            <span key={i} className={cn("h-[8px] flex-1 rounded-full", i < stamps ? "bg-bordeaux" : "bg-tile")} />
          ))}
        </div>
        <div className="grid grid-cols-2 gap-[8px]">
          <button disabled={busy} onClick={() => void act({ kind: "stamp" })} className={primary}>
            <Plus className="size-[18px]" /> 1 tampon
          </button>
          <button disabled={busy || !full} onClick={() => void act({ kind: "reward" })} className={secondary}>
            <Gift className="size-[18px]" /> Récompense
          </button>
        </div>
      </>
    );
  }
  return <AmountActions card={card} busy={busy} act={act} />;
}

function AmountActions({ card, busy, act }: { card: Exclude<Card, { type: "Tampons" }>; busy: boolean; act: (a: Action) => Promise<boolean> }) {
  const [text, setText] = useState("");
  const amount = parseEuros(text);
  const run = async (action: Action) => {
    if (await act(action)) setText("");
  };

  return (
    <>
      {card.type === "Réduction" ? (
        <p className="mt-[4px] text-[14px] font-semibold">
          Réduction −{card.rate} %{card.reason ? ` (${card.reason})` : ""}
        </p>
      ) : (
        <p className="mt-[4px] text-[14px] font-semibold">{card.type === "Points" ? "Points" : "Cagnotte"} : {card.balanceText}</p>
      )}
      <label className="mt-[12px] block text-[13px] text-ink/60" htmlFor="montant">
        Montant de l’achat, en euros
      </label>
      <input
        id="montant"
        value={text}
        onChange={(e) => setText(e.target.value)}
        inputMode="decimal"
        placeholder="Ex. 12,50"
        className="mt-[4px] h-[48px] w-full rounded-[14px] bg-card2 px-[12px] text-[18px] outline-none focus:ring-2 focus:ring-bordeaux/40"
      />
      <button
        disabled={busy || !amount}
        onClick={() => amount && void run(card.type === "Réduction" ? { kind: "discount", amount } : { kind: "purchase", amount })}
        className={cn(primary, "mt-[8px] w-full")}
      >
        Enregistrer l’achat
      </button>
      {card.type === "Cashback" && (
        <button disabled={busy || !amount || card.balance <= 0} onClick={() => amount && void run({ kind: "spend", amount })} className={cn(secondary, "mt-[8px] w-full")}>
          Utiliser la cagnotte
        </button>
      )}
      {card.type === "Réduction" && card.vouchers.length > 0 && (
        <button disabled={busy || !amount} onClick={() => amount && void run({ kind: "discount", amount, useVoucher: true })} className={cn(secondary, "mt-[8px] w-full")}>
          Utiliser son bon de −{card.vouchers[0]} %
        </button>
      )}
      {card.type === "Points" && (
        <div className="mt-[12px] flex flex-col gap-[6px]">
          {card.gifts.map((g) => (
            <button key={g.id} disabled={busy || !g.available} onClick={() => void run({ kind: "gift", rewardId: g.id })} className={cn(secondary, "justify-between px-[16px]")}>
              <span className="truncate">{g.name}</span>
              <span className="shrink-0 text-[13px]">{g.cost} pts</span>
            </button>
          ))}
        </div>
      )}
    </>
  );
}
