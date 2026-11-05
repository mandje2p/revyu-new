"use client";

import Image from "next/image";
import { useParams } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState, type FormEvent } from "react";
import { DesignedPass } from "@/components/sites/dashboard/designed-pass";
import { PassCard } from "@/components/sites/dashboard/pass-preview";
import { programRule, type PassDesign, type ProgramType } from "@/components/sites/dashboard/store";
import { publicUrl, withBase } from "@/lib/base-path";
import { apiUrl } from "@/lib/api";
import { referralRewards } from "@/lib/referral";
import { cashbackReferral, discountReferral, pointsReferral } from "@/lib/purchases";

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
type Card = { firstName: string; name: string; code: string; id?: string; walletToken?: string; stamps?: number; balance?: number };
type Invite = { firstName: string; bonus: number; credit?: number; points?: number; discount?: number; boost?: number; boostDays?: number };

/** « Parrainez un ami » text, from the rewards set in the programme wizard. */
function referralText({ referrer, referee }: { referrer: number; referee: number }) {
  const stamps = (n: number) => `${n} tampon${n > 1 ? "s" : ""}`;
  if (referrer && referee) return `À sa première visite, vous recevez ${stamps(referrer)} et votre ami ${stamps(referee)} en bonus.`;
  if (referrer) return `Vous recevez ${stamps(referrer)} à la première visite de chaque ami parrainé.`;
  if (referee) return `Votre ami reçoit ${stamps(referee)} en bonus à sa première visite.`;
  return "Invitez vos proches à rejoindre la carte de fidélité.";
}

/** Same text for a Cashback programme: euros in the cagnotte, and the friend's boosted rate. */
function cashbackReferralText(design: Partial<PassDesign>, rate: number) {
  const { referrer, referee, boost, boostDays } = cashbackReferral(design);
  const parts = [
    referrer && referee
      ? `À son premier achat, vous recevez ${referrer} € et votre ami ${referee} € dans votre cagnotte.`
      : referrer
        ? `Vous recevez ${referrer} € dans votre cagnotte au premier achat de chaque ami parrainé.`
        : referee
          ? `Votre ami reçoit ${referee} € dans sa cagnotte à son premier achat.`
          : "",
    boost > rate ? `Pendant ${boostDays} jours, ses achats lui rapportent ${boost} % au lieu de ${rate} %.` : "",
  ].filter(Boolean);
  return parts.join(" ") || "Invitez vos proches à rejoindre la carte de fidélité.";
}

/** Same text for a Points programme: points for both, and the friend's doubled points. */
function pointsReferralText(design: Partial<PassDesign>) {
  const { referrer, referee, double, boostDays } = pointsReferral(design);
  const parts = [
    referrer && referee
      ? `À son premier achat, vous recevez ${referrer} points et votre ami ${referee} points.`
      : referrer
        ? `Vous recevez ${referrer} points au premier achat de chaque ami parrainé.`
        : referee
          ? `Votre ami reçoit ${referee} points à son premier achat.`
          : "",
    double ? `Pendant ${boostDays} jours, ses achats lui rapportent deux fois plus de points.` : "",
  ].filter(Boolean);
  return parts.join(" ") || "Invitez vos proches à rejoindre la carte de fidélité.";
}

/** Same text for a Réduction programme: the friend's first purchase, and the sponsor's voucher. */
function discountReferralText(program: { stampsGoal: number; design: PassDesign | null }) {
  const { referee, referrer } = discountReferral({ stampsGoal: program.stampsGoal, design: program.design ?? undefined });
  const parts = [
    referee > program.stampsGoal ? `Votre ami a −${referee} % sur son premier achat.` : "",
    referrer ? `Vous recevez un bon de −${referrer} % pour votre prochain achat dès qu’il est venu.` : "",
  ].filter(Boolean);
  return parts.join(" ") || "Invitez vos proches à rejoindre la carte de fidélité.";
}

/** « Julie vous invite » banner: what the friend gets. */
function inviteText(invite: Invite) {
  if (invite.discount !== undefined) return invite.discount ? ` : −${invite.discount} % sur votre premier achat` : "";
  if (invite.points !== undefined) {
    const parts = [invite.points ? `${invite.points} points offerts à votre premier achat` : "", invite.boostDays ? `points doublés pendant ${invite.boostDays} jours` : ""].filter(Boolean);
    return parts.length ? ` : ${parts.join(", puis ")}` : "";
  }
  if (invite.credit !== undefined) {
    const parts = [invite.credit ? `${invite.credit} € offerts dans votre cagnotte à votre premier achat` : "", invite.boost ? `${invite.boost} % de cashback pendant ${invite.boostDays} jours` : ""].filter(Boolean);
    return parts.length ? ` : ${parts.join(", puis ")}` : "";
  }
  return invite.bonus ? ` : ${invite.bonus} tampon${invite.bonus > 1 ? "s" : ""} offert${invite.bonus > 1 ? "s" : ""} à votre première visite` : "";
}

// Apple Wallet only opens on iPhone, iPad and Safari on a Mac.
const isAppleDevice = () => typeof navigator !== "undefined" && /iPhone|iPad|iPod|Macintosh/.test(navigator.userAgent);

function AppleWalletButton({ href, className, onClick }: { href: string; className?: string; onClick?: () => void }) {
  return (
    <a href={href} onClick={onClick} className={`flex h-[50px] w-fit items-center gap-[10px] rounded-[12px] bg-black px-[18px] text-white ${className ?? ""}`}>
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
  );
}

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
  const [sheet, setSheet] = useState(false);
  // Opened from a friend's « Parrainez un ami » link (?parrain=<their member id>).
  const [parrain, setParrain] = useState<string | null>(null);
  const [invite, setInvite] = useState<Invite | null>(null);
  const [shared, setShared] = useState(false);
  const savedKey = `nina-carte-${passId}`;

  useEffect(() => {
    try {
      const saved = localStorage.getItem(savedKey);
      if (saved) setMe(JSON.parse(saved) as Card);
    } catch {
      // No storage: the customer just signs up again.
    }
    // Opened from the QR code on the customer's file in the dashboard (#carte=<id>&t=<token>):
    // bring their card back on this phone. The token stays in the hash, never sent in page requests.
    const hash = new URLSearchParams(window.location.hash.slice(1));
    const cardId = hash.get("carte");
    const cardToken = hash.get("t");
    if (cardId && cardToken) {
      window.history.replaceState(null, "", window.location.pathname + window.location.search);
      fetch(apiUrl(`/public/carte/${encodeURIComponent(cardId)}?t=${encodeURIComponent(cardToken)}`))
        .then(async (res) => {
          const body = (await res.json()) as { member?: Card; error?: string };
          if (!res.ok || !body.member) throw new Error(body.error ?? "Carte introuvable");
          setMe(body.member);
          setSheet(true);
          try {
            localStorage.setItem(savedKey, JSON.stringify(body.member));
          } catch {
            // Not remembered on this phone; scanning the QR code again brings it back.
          }
        })
        .catch(() => setError("Cette carte est introuvable. Demandez au commerçant de vous montrer à nouveau le QR code."));
    }
    const sponsor = new URLSearchParams(window.location.search).get("parrain");
    setParrain(sponsor);
    fetch(apiUrl(`/public/programme/${encodeURIComponent(passId)}${sponsor ? `?parrain=${encodeURIComponent(sponsor)}` : ""}`))
      .then(async (res) => {
        if (res.status === 404) return setState("missing");
        if (!res.ok) return setState("error");
        const body = (await res.json()) as {
          program: PublicProgram;
          businessName: string | null;
          appleWallet?: boolean;
          referral?: Invite | null;
        };
        setProgram(body.program);
        setBusinessName(body.businessName);
        setAppleWallet(Boolean(body.appleWallet));
        setInvite(body.referral ?? null);
        setState("ready");
      })
      .catch(() => setState("error"));
  }, [passId, savedKey]);

  // Stamps added at the counter show up on this page: refreshed every few seconds and when the page comes back.
  const cardId = me?.id;
  const cardToken = me?.walletToken;
  useEffect(() => {
    if (!cardId || !cardToken) return;
    const refresh = () => {
      if (document.hidden) return;
      fetch(apiUrl(`/public/carte/${encodeURIComponent(cardId)}?t=${encodeURIComponent(cardToken)}`))
        .then((res) => (res.ok ? res.json() : null))
        .then((body: { member?: Card } | null) => {
          const stamps = body?.member?.stamps;
          const balance = body?.member?.balance ?? 0;
          if (typeof stamps !== "number") return;
          setMe((cur) => {
            if (!cur || (cur.stamps === stamps && (cur.balance ?? 0) === balance)) return cur;
            const next = { ...cur, stamps, balance };
            try {
              localStorage.setItem(savedKey, JSON.stringify(next));
            } catch {
              // Not remembered on this phone: the next refresh shows it again.
            }
            return next;
          });
        })
        .catch(() => undefined);
    };
    refresh();
    const id = setInterval(refresh, 10_000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [cardId, cardToken, savedKey]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setSending(true);
    setError("");
    try {
      const res = await fetch(apiUrl(`/public/rejoindre/${encodeURIComponent(passId)}`), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...f, ...(invite && parrain ? { parrain } : {}) }),
      });
      const body = (await res.json()) as { member?: Card; error?: string };
      if (!res.ok || !body.member) throw new Error(body.error ?? "Inscription impossible pour le moment.");
      setMe(body.member);
      setSheet(true);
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
  const walletHref = me && appleWallet && me.id && me.walletToken ? apiUrl(`/public/wallet/${encodeURIComponent(me.id)}?t=${me.walletToken}`) : null;
  // Opens once the card is ready (sign-up or QR code), on Apple devices only.
  const showSheet = Boolean(walletHref && sheet && isAppleDevice());

  return (
    <main className="flex min-h-screen flex-col items-center bg-cream px-[16px] py-[32px] text-ink">
      <AnimatePresence>
        {showSheet && walletHref ? (
          <>
            <motion.div
              key="backdrop"
              className="fixed inset-0 z-40 bg-ink/35"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSheet(false)}
            />
            <motion.div
              key="sheet"
              role="dialog"
              aria-modal="true"
              aria-labelledby="wallet-sheet-title"
              className="fixed inset-x-0 bottom-0 z-50 mx-auto w-full max-w-[460px] rounded-t-[28px] bg-cream px-[24px] pt-[10px] pb-[max(24px,env(safe-area-inset-bottom))] text-center shadow-[0_-18px_50px_-20px_rgba(32,30,29,0.45)]"
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
            >
              <span className="mx-auto mb-[18px] block h-[5px] w-[40px] rounded-full bg-ink/15" />
              <h2 id="wallet-sheet-title" className="font-heading text-[26px] leading-[30px]">
                Votre carte est presque prête !
              </h2>
              <p className="mt-[6px] text-[14px] text-ink/60">Pour l’ajouter à votre iPhone :</p>
              <ol className="mx-auto mt-[16px] max-w-[320px] space-y-[12px] text-left text-[15px]">
                {["Appuyez sur le bouton ci-dessous.", "Puis sur « Ajouter » en haut à droite de l’aperçu."].map((step, i) => (
                  <li key={step} className="flex items-start gap-[12px]">
                    <span className="flex size-[28px] shrink-0 items-center justify-center rounded-full bg-bordeaux text-[13px] font-bold text-cream">{i + 1}</span>
                    <span className="pt-[3px]">{step}</span>
                  </li>
                ))}
              </ol>
              <AppleWalletButton href={walletHref} className="mx-auto mt-[20px]" onClick={() => setSheet(false)} />
              <button onClick={() => setSheet(false)} className="mt-[12px] text-[13.5px] font-semibold text-ink/55 hover:text-ink">
                Plus tard
              </button>
            </motion.div>
          </>
        ) : null}
      </AnimatePresence>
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
              c={{ name: program.name, type: program.type, goal: program.stampsGoal, businessName: shop, design: program.design, qrValue: me?.code, memberName: me?.firstName, filled: me ? (me.stamps ?? 0) : undefined, balance: me ? (me.balance ?? 0) : undefined }}
            />
          ) : (
            <PassCard className="mt-[20px] w-[280px]" goal={program.stampsGoal} businessName={shop} filled={me?.stamps ?? 0} memberName={me ? me.firstName : "Vous"} qrValue={me?.code} />
          )}

          {me ? (
            <div className="mt-[16px] rounded-[16px] bg-panel px-[18px] py-[12px]">
              <p className="text-[11px] font-bold tracking-[0.12em] text-ink/50 uppercase">Votre code carte</p>
              <p className="font-mono text-[24px] tracking-[0.1em]">{me.code}</p>
            </div>
          ) : null}

          {walletHref ? <AppleWalletButton href={walletHref} className="mt-[16px]" /> : null}

          {me?.id && program.design?.referral ? (
            <div className="mt-[18px] w-full rounded-[18px] bg-panel p-[16px] text-left">
              <p className="font-heading text-[20px] leading-[24px]">Parrainez un ami</p>
              <p className="mt-[4px] text-[13.5px] leading-[18px] text-ink/65">
                {program.type === "Cashback"
                  ? cashbackReferralText(program.design, program.stampsGoal)
                  : program.type === "Points"
                    ? pointsReferralText(program.design)
                    : program.type === "Réduction"
                      ? discountReferralText(program)
                    : referralText(referralRewards(program.design))}
              </p>
              <button
                type="button"
                onClick={async () => {
                  const url = publicUrl(`/rejoindre/${passId}?parrain=${encodeURIComponent(me.id!)}`);
                  const text = `Rejoins la carte de fidélité ${shop} avec mon lien :`;
                  try {
                    if (navigator.share) await navigator.share({ title: shop, text, url });
                    else {
                      await navigator.clipboard.writeText(`${text} ${url}`);
                      setShared(true);
                    }
                  } catch {
                    // Share sheet closed: nothing to do.
                  }
                }}
                className="mt-[12px] h-[46px] w-full rounded-[14px] bg-bordeaux text-[15px] font-semibold text-cream hover:bg-bordeaux/90"
              >
                {shared ? "Lien copié ✓" : "Partager mon lien"}
              </button>
            </div>
          ) : null}

          {me ? null : program.status === "En pause" ? (
            <p className="mt-[18px] text-[13.5px] font-semibold text-bordeaux">Les inscriptions sont en pause pour le moment.</p>
          ) : (
            <form onSubmit={submit} className="mt-[20px] w-full space-y-[8px] text-left">
              {invite ? (
                <p className="rounded-[14px] bg-gold/20 px-[12px] py-[10px] text-center text-[13.5px] font-semibold">
                  🎁 {invite.firstName} vous invite
                  {inviteText(invite)}
                </p>
              ) : null}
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
