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

type Invitation = { code: string; name: string; business: string; email: string };

const errorOf = async (res: Response | null, fallback: string) =>
  res ? (((await res.json().catch(() => ({}))) as { error?: string }).error ?? fallback) : "Serveur injoignable. Vérifiez la connexion.";

export default function StaffScannerPage() {
  const [token, setToken] = useState<string | null>(null);
  const [me, setMe] = useState<{ name: string; business: string } | null>(null);
  const [status, setStatus] = useState<"loading" | "out" | "invite" | "ready">("loading");
  const [invitation, setInvitation] = useState<Invitation | null>(null);
  const [error, setError] = useState("");
  const started = useRef(false);

  /** Opens the scanner with a phone token, or shows the sign-in when it no longer works. */
  const enter = async (current: string | null) => {
    if (!current) return setStatus("out");
    const res = await send("moi", current).catch(() => null);
    if (res?.status === 401) store(null);
    if (!res?.ok) {
      if (res?.status === 402) setError("L’accès de ce commerce est suspendu.");
      return setStatus("out");
    }
    store(current);
    setToken(current);
    setMe((await res.json()) as { name: string; business: string });
    setError("");
    setStatus("ready");
  };

  useEffect(() => {
    // A code only works once: React's double effect in development must not send it twice.
    if (started.current) return;
    started.current = true;
    void (async () => {
      const hash = new URLSearchParams(window.location.hash.slice(1));
      const code = hash.get("code");
      const invite = hash.get("invitation");
      // Codes must not stay in the address bar or the history.
      if (code || invite) window.history.replaceState(null, "", window.location.pathname);
      if (invite) {
        const res = await fetch(apiUrl(`/serveur/invitation?code=${encodeURIComponent(invite)}`), { cache: "no-store" }).catch(() => null);
        if (res?.ok) {
          setInvitation({ code: invite, ...((await res.json()) as Omit<Invitation, "code">) });
          return setStatus("invite");
        }
        setError(await errorOf(res, "Lien invalide."));
        return setStatus("out");
      }
      let current = stored();
      if (code) {
        const res = await send("connexion", null, { code }).catch(() => null);
        if (res?.ok) current = ((await res.json()) as { token: string }).token;
        else setError(await errorOf(res, "Connexion impossible."));
      }
      await enter(current);
    })();
  }, []);

  const signOut = async () => {
    if (!window.confirm("Se déconnecter de ce téléphone ? Pour revenir, il faudra votre e-mail et votre mot de passe, ou un nouveau QR code du responsable.")) return;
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
        <Scanner token={token} onLost={() => void enter(null)} />
      ) : status === "invite" && invitation ? (
        <InviteForm invitation={invitation} onDone={(t) => void enter(t)} />
      ) : status === "out" ? (
        <SignIn error={error} onDone={(t) => void enter(t)} />
      ) : null}
    </main>
  );
}

const field = "mt-[4px] h-[48px] w-full rounded-[14px] bg-card2 px-[12px] text-[16px] outline-none focus:ring-2 focus:ring-bordeaux/40";
const submit = "mt-[16px] h-[52px] w-full rounded-[16px] bg-bordeaux text-[15px] font-semibold text-cream disabled:opacity-50";

/** The invitation link: the waiter chooses their e-mail and password, then lands on the scanner. */
function InviteForm({ invitation, onDone }: { invitation: Invitation; onDone: (token: string) => void }) {
  const [email, setEmail] = useState(invitation.email);
  const [password, setPassword] = useState("");
  const [again, setAgain] = useState("");
  const [problem, setProblem] = useState("");
  const [busy, setBusy] = useState(false);
  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (password.length < 8) return setProblem("Le mot de passe doit faire au moins 8 caractères.");
    if (password !== again) return setProblem("Les deux mots de passe sont différents.");
    setBusy(true);
    const res = await send("invitation", null, { code: invitation.code, email, password }).catch(() => null);
    setBusy(false);
    if (!res?.ok) return setProblem(await errorOf(res, "Enregistrement impossible."));
    onDone(((await res.json()) as { token: string }).token);
  };
  return (
    <form onSubmit={save} className="rounded-[24px] bg-panel p-[20px]">
      <h1 className="font-heading text-[28px] leading-[32px]">Bienvenue {invitation.name}</h1>
      <p className="mt-[6px] text-[14px] text-ink/70">Choisissez votre e-mail et votre mot de passe pour le scanner{invitation.business ? ` de ${invitation.business}` : ""}.</p>
      <label className="mt-[16px] block text-[13px] text-ink/60">
        E-mail
        <input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className={field} />
      </label>
      <label className="mt-[12px] block text-[13px] text-ink/60">
        Mot de passe (8 caractères minimum)
        <input type="password" required autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} className={field} />
      </label>
      <label className="mt-[12px] block text-[13px] text-ink/60">
        Encore une fois
        <input type="password" required autoComplete="new-password" value={again} onChange={(e) => setAgain(e.target.value)} className={field} />
      </label>
      {problem && <p className="mt-[10px] text-[13px] font-semibold text-bordeaux">{problem}</p>}
      <button disabled={busy} className={submit}>
        Accéder au scanner
      </button>
    </form>
  );
}

/** A waiter's sign-in: e-mail and password, or their QR code. */
function SignIn({ error, onDone }: { error: string; onDone: (token: string) => void }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [problem, setProblem] = useState(error);
  const [busy, setBusy] = useState(false);
  const login = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const res = await send("login", null, { email, password }).catch(() => null);
    setBusy(false);
    if (!res?.ok) return setProblem(await errorOf(res, "Connexion impossible."));
    onDone(((await res.json()) as { token: string }).token);
  };
  return (
    <form onSubmit={login} className="rounded-[24px] bg-panel p-[20px]">
      <h1 className="font-heading text-[28px] leading-[32px]">Accès serveur</h1>
      <p className="mt-[6px] text-[14px] text-ink/70">Connectez-vous avec l’e-mail et le mot de passe choisis grâce à votre lien d’invitation, ou scannez votre QR code.</p>
      <label className="mt-[16px] block text-[13px] text-ink/60">
        E-mail
        <input type="email" required autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} className={field} />
      </label>
      <label className="mt-[12px] block text-[13px] text-ink/60">
        Mot de passe
        <input type="password" required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} className={field} />
      </label>
      {problem && <p className="mt-[10px] text-[13px] font-semibold text-bordeaux">{problem}</p>}
      <button disabled={busy} className={submit}>
        Se connecter
      </button>
      <p className="mt-[12px] text-center text-[12.5px] text-ink/55">Mot de passe oublié ? Demandez un nouveau lien d’invitation à votre responsable.</p>
    </form>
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
