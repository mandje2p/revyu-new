"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Delete, Gift, X } from "lucide-react";
import type { Member } from "./data";
import { useDashboard, type Program } from "./store";
import { Avatar } from "./ui";
import { earning, euros, formatCredit, parseEuros, pointRewards } from "@/lib/purchases";
import { cn } from "@/lib/utils";

// Points and Cashback at the counter. Once the card is scanned, the customer's page: who they are,
// the card's rule and their balance, then two buttons: « Ajouter » (the amount of the purchase on a
// big keypad) and « Utiliser » (a gift for points, the cagnotte for cashback).

/** What just happened, for the scanner's green screen. `full`: the customer stays on screen (a gift is ready). */
export type AmountDone = { title: string; detail: string; full: boolean };

type Step = "client" | "add" | "use";

const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", ",", "0", "del"] as const;

/** Adds a key to the typed amount: at most 5 digits of euros and 2 of cents. */
function press(text: string, key: string) {
  if (key === "del") return text.slice(0, -1);
  if (key === ",") return text.includes(",") ? text : `${text || "0"},`;
  const [whole, cents] = text.split(",");
  if (cents !== undefined) return cents.length >= 2 ? text : text + key;
  if (whole === "0") return key;
  return whole.length >= 5 ? text : text + key;
}

const memberSince = (at?: string) => (at ? `Membre depuis ${new Date(at).toLocaleDateString("fr-FR", { month: "short", year: "numeric" })}` : "Membre");

export function PurchaseScreen({ member, program, onDone, onClose }: { member: Member; program: Program; onDone: (done: AmountDone) => void; onClose: () => void }) {
  const { addPurchase, spendBalance, balance, events } = useDashboard();
  const [step, setStep] = useState<Step>("client");
  const [text, setText] = useState("");
  const points = program.type === "Points";
  const paused = program.status === "En pause";
  const held = balance(member.id);
  const cents = parseEuros(text);
  const { earn, label } = earning(program, member, events, new Date().toISOString());
  const unit = (n: number) => formatCredit(program.type, n);
  const rewards = points ? pointRewards(program) : [];
  const giftReady = rewards.some((r) => held >= r.cost);
  const rule = points ? `${rewards[0].cost} points = ${rewards[0].name}` : `${program.stampsGoal} % de chaque achat en cagnotte`;

  const go = (next: Step) => {
    setText(next === "use" && !points && held ? (held / 100).toFixed(2).replace(".", ",") : "");
    setStep(next);
  };

  const add = () => {
    if (paused || !cents) return;
    // Un événement en cours (points / cashback doublés, bonus offert) est compris dans ce qui est rapporté.
    const done = addPurchase(member.id, cents);
    const won = done ? done.credit : earn(cents);
    const total = held + won;
    const giftNow = rewards.some((r) => total >= r.cost);
    const why = done?.promo ? ` · ${done.promo} 🎉` : "";
    onDone({ title: `+${unit(won)}`, detail: giftNow ? `Un cadeau est disponible 🎁${why}` : `${points ? "Points" : "Cagnotte"} : ${unit(total)}${why}`, full: giftNow });
  };

  const useCagnotte = () => {
    if (paused || !cents) return;
    const used = Math.min(cents, held);
    spendBalance(member.id, used);
    onDone({ title: `−${euros(used)}`, detail: `Cagnotte utilisée · il reste ${euros(held - used)}`, full: false });
  };

  // A computer's keyboard works on the keypad steps too: digits, comma, backspace, Enter, Escape.
  const latest = useRef({ step, add, useCagnotte, onClose });
  latest.current = { step, add, useCagnotte, onClose };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const { step: now } = latest.current;
      if (e.key === "Escape") {
        if (now === "client") latest.current.onClose();
        else setStep("client");
      } else if (now === "client" || (now === "use" && points)) return;
      else if (/^\d$/.test(e.key)) setText((t) => press(t, e.key));
      else if (e.key === "," || e.key === ".") setText((t) => press(t, ","));
      else if (e.key === "Backspace") setText((t) => press(t, "del"));
      else if (e.key === "Enter") (now === "add" ? latest.current.add : latest.current.useCagnotte)();
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [points]);

  const keypad = (
    <div className="mt-[10px] grid grid-cols-3 gap-[8px]" role="group" aria-label="Clavier du montant">
      {KEYS.map((k) => (
        <button
          key={k}
          type="button"
          onClick={() => setText((t) => press(t, k))}
          aria-label={k === "del" ? "Effacer" : k}
          className="flex h-[58px] items-center justify-center rounded-[16px] bg-panel font-heading text-[26px] active:bg-tile"
        >
          {k === "del" ? <Delete className="size-[22px]" /> : k}
        </button>
      ))}
    </div>
  );

  const amountBox = (title: string, hint: string) => (
    <div className="mt-[16px] rounded-[18px] bg-panel px-[16px] py-[14px] text-center">
      <p className="text-[12px] font-bold tracking-[0.12em] text-ink/50 uppercase">{title}</p>
      <p className={cn("font-heading text-[48px] leading-[54px] tabular-nums", !text && "text-ink/25")}>{text || "0"} €</p>
      <p className="min-h-[20px] text-[14px] font-semibold text-olive-dark">{hint}</p>
    </div>
  );

  return (
    <div role="dialog" aria-label={`Carte de ${member.name}`} className="fixed inset-0 z-40 overflow-y-auto bg-cream text-ink">
      <div className="mx-auto flex min-h-full w-full max-w-[460px] flex-col px-[16px] pt-[max(16px,env(safe-area-inset-top))] pb-[max(16px,env(safe-area-inset-bottom))]">
        <div className="flex h-[48px] items-center justify-between">
          {step === "client" ? (
            <button type="button" onClick={onClose} aria-label="Fermer" className="-ml-[8px] flex size-[44px] items-center justify-center">
              <X className="size-[24px]" />
            </button>
          ) : (
            <button type="button" onClick={() => setStep("client")} aria-label="Retour" className="-ml-[8px] flex size-[44px] items-center justify-center">
              <ArrowLeft className="size-[24px]" />
            </button>
          )}
          <button type="button" onClick={onClose} className="text-[15px] font-semibold text-ink/55">
            Scanner à nouveau
          </button>
        </div>

        {step === "client" && (
          <>
            <section className="mt-[8px] flex items-center gap-[16px] rounded-[24px] bg-panel p-[18px]">
              <Avatar initials={member.initials} size={60} />
              <div className="min-w-0">
                <p className="text-[12px] font-bold tracking-[0.14em] text-ink/45 uppercase">Client</p>
                <p className="truncate font-heading text-[26px] leading-[30px]">{member.name}</p>
                <p className="text-[14px] text-ink/60">{memberSince(member.joinedAt)}</p>
              </div>
            </section>

            <section className="mt-[12px] rounded-[24px] bg-panel p-[18px]">
              <p className="flex items-center gap-[8px] text-[12px] font-bold tracking-[0.14em] text-ink/50 uppercase">
                <span className={cn("size-[9px] rounded-full", points ? "bg-gold" : "bg-olive-dark")} />
                {points ? "Points" : "Cashback"}
              </p>
              <p className="mt-[8px] font-heading text-[24px] leading-[28px]">{rule}</p>
              <div className="mt-[14px] rounded-[18px] bg-cream px-[16px] py-[14px]">
                <p className="font-heading text-[44px] leading-[48px] tabular-nums">{points ? held.toLocaleString("fr-FR") : euros(held)}</p>
                <p className="text-[14px] text-ink/60">{points ? "points cumulés" : "dans la cagnotte"}</p>
              </div>
              {giftReady && <p className="mt-[10px] text-[14px] font-semibold text-olive-dark">Un cadeau est disponible 🎁</p>}
            </section>

            <div className="mt-auto pt-[16px]">
              <div className="rounded-[24px] bg-panel p-[12px]">
                <button
                  type="button"
                  disabled={paused}
                  onClick={() => go("add")}
                  className="h-[58px] w-full rounded-[18px] bg-bordeaux text-[17px] font-semibold text-cream disabled:bg-ink/15 disabled:text-ink/45"
                >
                  {paused ? "Carte en pause" : points ? "Ajouter des points" : "Ajouter du cashback"}
                </button>
                <button
                  type="button"
                  disabled={paused || (points ? !giftReady : held <= 0)}
                  onClick={() => go("use")}
                  className={cn(
                    "mt-[8px] h-[54px] w-full rounded-[18px] text-[16px] font-semibold disabled:text-ink/35",
                    giftReady || (!points && held > 0) ? "bg-gold text-ink" : "bg-cream",
                  )}
                >
                  Utiliser
                </button>
              </div>
            </div>
          </>
        )}

        {step === "add" && (
          <>
            <p className="mt-[4px] font-heading text-[24px]">{member.name}</p>
            <p className="text-[14px] text-ink/60">{label}</p>
            {amountBox("Montant de l’achat", cents ? `+${unit(earn(cents))}${points ? "" : " dans la cagnotte"}` : "")}
            {keypad}
            <button
              type="button"
              disabled={!cents}
              onClick={add}
              className="mt-[12px] h-[60px] w-full rounded-[18px] bg-bordeaux text-[17px] font-semibold text-cream disabled:bg-ink/15 disabled:text-ink/45"
            >
              {cents ? `Valider · +${unit(earn(cents))}` : "Valider l’achat"}
            </button>
          </>
        )}

        {step === "use" && points && (
          <>
            <p className="mt-[4px] font-heading text-[24px]">Offrir un cadeau</p>
            <p className="text-[14px] text-ink/60">{member.name} a {unit(held)}.</p>
            <div className="mt-[14px] flex flex-col gap-[8px]">
              {rewards.map((r) => {
                const ready = held >= r.cost;
                return (
                  <div key={r.id} className="rounded-[20px] bg-panel p-[14px]">
                    <div className="flex items-center gap-[12px]">
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[16px] font-semibold">{r.name}</span>
                        <span className={cn("block text-[13px]", ready ? "font-semibold text-olive-dark" : "text-ink/55")}>
                          {ready ? `${unit(r.cost)} · disponible` : `${unit(r.cost)} · encore ${unit(r.cost - held)}`}
                        </span>
                      </span>
                      <button
                        type="button"
                        disabled={!ready}
                        onClick={() => {
                          spendBalance(member.id, r.cost, r.name);
                          onDone({ title: "Cadeau offert 🎁", detail: `${r.name} · il reste ${unit(held - r.cost)}`, full: false });
                        }}
                        className="flex h-[44px] shrink-0 items-center gap-[6px] rounded-[14px] bg-gold px-[14px] text-[14px] font-semibold disabled:bg-ink/10 disabled:text-ink/40"
                      >
                        <Gift className="size-[16px]" /> Offrir
                      </button>
                    </div>
                    <div className="mt-[10px] h-[6px] overflow-hidden rounded-full bg-tile">
                      <div className="h-full rounded-full bg-gold" style={{ width: `${Math.min(100, (held / r.cost) * 100)}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}

        {step === "use" && !points && (
          <>
            <p className="mt-[4px] font-heading text-[24px]">Utiliser la cagnotte</p>
            <p className="text-[14px] text-ink/60">{member.name} a {euros(held)} dans sa cagnotte.</p>
            {amountBox("Montant utilisé", cents && cents > held ? `Au plus ${euros(held)}` : "À déduire du prix à payer")}
            {keypad}
            <button
              type="button"
              disabled={!cents}
              onClick={useCagnotte}
              className="mt-[12px] h-[60px] w-full rounded-[18px] bg-gold text-[17px] font-semibold text-ink disabled:bg-ink/15 disabled:text-ink/45"
            >
              {cents ? `Utiliser ${euros(Math.min(cents, held))}` : "Utiliser la cagnotte"}
            </button>
          </>
        )}
      </div>
    </div>
  );
}
