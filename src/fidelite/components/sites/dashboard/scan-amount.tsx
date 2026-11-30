"use client";

import { useEffect, useRef, useState } from "react";
import { Delete, Gift, Wallet } from "lucide-react";
import type { Member } from "./data";
import { useDashboard, type Program } from "./store";
import { earning, euros, formatCredit, parseEuros, pointRewards } from "@/lib/purchases";
import { cn } from "@/lib/utils";

// The scanner's screen for a Points or Cashback card: the amount of the purchase on a big keypad
// (no phone keyboard to wait for), one button to validate. The gift or the cagnotte is offered
// only when there is one to give.

/** What just happened, for the scanner's green screen. */
export type AmountDone = { title: string; detail: string };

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

export function ScanAmount({ member, program, onDone }: { member: Member; program: Program; onDone: (done: AmountDone) => void }) {
  const { addPurchase, spendBalance, balance, events } = useDashboard();
  const [text, setText] = useState("");
  const points = program.type === "Points";
  const paused = program.status === "En pause";
  const held = balance(member.id);
  const cents = parseEuros(text);
  const { earn, label } = earning(program, member, events, new Date().toISOString());
  const unit = (n: number) => formatCredit(program.type, n);
  // The best gift the points already pay for, if any.
  const gift = points ? [...pointRewards(program)].reverse().find((r) => held >= r.cost) : undefined;

  const validate = () => {
    if (paused || !cents) return;
    const won = earn(cents);
    addPurchase(member.id, cents);
    onDone({ title: `+${unit(won)}`, detail: `${points ? "Points" : "Cagnotte"} : ${unit(held + won)}` });
  };

  // A computer's keyboard works too: digits, comma, backspace, Enter.
  const latest = useRef({ validate });
  latest.current = { validate };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (/^\d$/.test(e.key)) setText((t) => press(t, e.key));
      else if (e.key === "," || e.key === ".") setText((t) => press(t, ","));
      else if (e.key === "Backspace") setText((t) => press(t, "del"));
      else if (e.key === "Enter") latest.current.validate();
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <div>
      <div className="flex items-baseline justify-between gap-[10px]">
        <p className="text-[13px] text-ink/60">
          {points ? "Points" : "Cagnotte"} : <span className="font-semibold text-ink">{unit(held)}</span>
        </p>
        <span className="rounded-full bg-cream px-[9px] py-[3px] text-[12px] font-semibold">{label}</span>
      </div>

      {gift && (
        <button
          type="button"
          disabled={paused}
          onClick={() => {
            spendBalance(member.id, gift.cost, gift.name);
            onDone({ title: "Cadeau offert 🎁", detail: `${gift.name} · il reste ${unit(held - gift.cost)}` });
          }}
          className="mt-[10px] flex w-full items-center gap-[10px] rounded-[16px] bg-gold px-[14px] py-[12px] text-left text-ink disabled:opacity-50"
        >
          <Gift className="size-[20px] shrink-0" />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[15px] font-semibold">{gift.name} disponible</span>
            <span className="block text-[12.5px] text-ink/70">Offrir maintenant · {unit(gift.cost)}</span>
          </span>
        </button>
      )}

      <div className="mt-[12px] rounded-[18px] bg-cream px-[16px] py-[14px] text-center">
        <p className="text-[12px] font-bold tracking-[0.12em] text-ink/50 uppercase">Montant de l’achat</p>
        <p className={cn("font-heading text-[44px] leading-[50px] tabular-nums", !text && "text-ink/25")}>{text || "0"} €</p>
        <p className="min-h-[20px] text-[14px] font-semibold text-olive-dark">{cents ? `+${unit(earn(cents))}${points ? "" : " dans la cagnotte"}` : ""}</p>
      </div>

      <div className="mt-[10px] grid grid-cols-3 gap-[8px]" role="group" aria-label="Clavier du montant">
        {KEYS.map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => setText((t) => press(t, k))}
            aria-label={k === "del" ? "Effacer" : k}
            className="flex h-[56px] items-center justify-center rounded-[14px] bg-cream font-heading text-[24px] active:bg-tile"
          >
            {k === "del" ? <Delete className="size-[22px]" /> : k}
          </button>
        ))}
      </div>

      <button
        type="button"
        disabled={paused || !cents}
        onClick={validate}
        className="mt-[10px] h-[58px] w-full rounded-[16px] bg-bordeaux text-[17px] font-semibold text-cream disabled:bg-ink/15 disabled:text-ink/45"
      >
        {paused ? "Carte en pause" : cents ? `Valider · +${unit(earn(cents))}` : "Valider l’achat"}
      </button>

      {!points && held > 0 && (
        <button
          type="button"
          disabled={paused}
          onClick={() => {
            const used = cents ? Math.min(cents, held) : held;
            spendBalance(member.id, used);
            onDone({ title: `−${euros(used)}`, detail: `Cagnotte utilisée · il reste ${euros(held - used)}` });
          }}
          className="mt-[8px] flex h-[48px] w-full items-center justify-center gap-[6px] rounded-[14px] bg-gold text-[15px] font-semibold text-ink disabled:opacity-50"
        >
          <Wallet className="size-[17px]" />
          {cents ? `Utiliser ${euros(Math.min(cents, held))} de cagnotte` : `Utiliser la cagnotte (${euros(held)})`}
        </button>
      )}
    </div>
  );
}
