"use client";

import { useEffect, useRef, useState } from "react";
import { Delete, Gift, Wallet, X } from "lucide-react";
import type { Member } from "./data";
import { useDashboard, type Program } from "./store";
import { earning, euros, formatCredit, parseEuros, pointRewards } from "@/lib/purchases";
import { cn } from "@/lib/utils";

// Points and Cashback at the counter: once the card is scanned, a full screen asks for the amount of
// the purchase on a big keypad (no phone keyboard to wait for), with one button to validate. The gift
// or the cagnotte is offered only when there is one to give.

/** What just happened, for the scanner's green screen. `full`: the customer stays on screen (a gift is ready). */
export type AmountDone = { title: string; detail: string; full: boolean };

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

export function PurchaseScreen({ member, program, onDone, onClose }: { member: Member; program: Program; onDone: (done: AmountDone) => void; onClose: () => void }) {
  const { addPurchase, spendBalance, balance, events } = useDashboard();
  const [text, setText] = useState("");
  const points = program.type === "Points";
  const paused = program.status === "En pause";
  const held = balance(member.id);
  const cents = parseEuros(text);
  const { earn, label } = earning(program, member, events, new Date().toISOString());
  const unit = (n: number) => formatCredit(program.type, n);
  const rewards = points ? pointRewards(program) : [];
  // The best gift the points already pay for, if any.
  const gift = [...rewards].reverse().find((r) => held >= r.cost);

  const validate = () => {
    if (paused || !cents) return;
    const won = earn(cents);
    const total = held + won;
    addPurchase(member.id, cents);
    const giftNow = rewards.some((r) => total >= r.cost);
    onDone({ title: `+${unit(won)}`, detail: giftNow ? "Un cadeau est disponible 🎁" : `${points ? "Points" : "Cagnotte"} : ${unit(total)}`, full: giftNow });
  };

  // A computer's keyboard works too: digits, comma, backspace, Enter, Escape.
  const latest = useRef({ validate, onClose });
  latest.current = { validate, onClose };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (/^\d$/.test(e.key)) setText((t) => press(t, e.key));
      else if (e.key === "," || e.key === ".") setText((t) => press(t, ","));
      else if (e.key === "Backspace") setText((t) => press(t, "del"));
      else if (e.key === "Enter") latest.current.validate();
      else if (e.key === "Escape") latest.current.onClose();
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <div role="dialog" aria-label={`Achat de ${member.name}`} className="fixed inset-0 z-40 overflow-y-auto bg-cream text-ink">
      <div className="mx-auto flex min-h-full w-full max-w-[460px] flex-col px-[16px] pt-[max(20px,env(safe-area-inset-top))] pb-[max(16px,env(safe-area-inset-bottom))]">
        <div className="flex items-start justify-between gap-[12px]">
          <div className="min-w-0">
            <p className="truncate font-heading text-[26px] leading-[30px]">{member.name}</p>
            <p className="mt-[2px] text-[14px] text-ink/60">
              {points ? "Points" : "Cagnotte"} : <span className="font-semibold text-ink">{unit(held)}</span> · {label}
            </p>
          </div>
          <button type="button" onClick={onClose} aria-label="Annuler" className="flex size-[44px] shrink-0 items-center justify-center rounded-full bg-panel">
            <X className="size-[20px]" />
          </button>
        </div>

        {gift && (
          <button
            type="button"
            disabled={paused}
            onClick={() => {
              spendBalance(member.id, gift.cost, gift.name);
              onDone({ title: "Cadeau offert 🎁", detail: `${gift.name} · il reste ${unit(held - gift.cost)}`, full: false });
            }}
            className="mt-[14px] flex w-full items-center gap-[10px] rounded-[16px] bg-gold px-[14px] py-[12px] text-left disabled:opacity-50"
          >
            <Gift className="size-[20px] shrink-0" />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[15px] font-semibold">{gift.name} disponible</span>
              <span className="block text-[12.5px] text-ink/70">Offrir maintenant · {unit(gift.cost)}</span>
            </span>
          </button>
        )}

        {!points && held > 0 && (
          <button
            type="button"
            disabled={paused}
            onClick={() => {
              const used = cents ? Math.min(cents, held) : held;
              spendBalance(member.id, used);
              onDone({ title: `−${euros(used)}`, detail: `Cagnotte utilisée · il reste ${euros(held - used)}`, full: false });
            }}
            className="mt-[14px] flex h-[50px] w-full items-center justify-center gap-[6px] rounded-[14px] bg-gold text-[15px] font-semibold disabled:opacity-50"
          >
            <Wallet className="size-[17px]" />
            {cents ? `Utiliser ${euros(Math.min(cents, held))} de cagnotte` : `Utiliser la cagnotte (${euros(held)})`}
          </button>
        )}

        <div className="mt-[16px] rounded-[18px] bg-panel px-[16px] py-[14px] text-center">
          <p className="text-[12px] font-bold tracking-[0.12em] text-ink/50 uppercase">Montant de l’achat</p>
          <p className={cn("font-heading text-[48px] leading-[54px] tabular-nums", !text && "text-ink/25")}>{text || "0"} €</p>
          <p className="min-h-[20px] text-[14px] font-semibold text-olive-dark">{cents ? `+${unit(earn(cents))}${points ? "" : " dans la cagnotte"}` : ""}</p>
        </div>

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

        <button
          type="button"
          disabled={paused || !cents}
          onClick={validate}
          className="mt-[12px] h-[60px] w-full rounded-[18px] bg-bordeaux text-[17px] font-semibold text-cream disabled:bg-ink/15 disabled:text-ink/45"
        >
          {paused ? "Carte en pause" : cents ? `Valider · +${unit(earn(cents))}` : "Valider l’achat"}
        </button>
      </div>
    </div>
  );
}
