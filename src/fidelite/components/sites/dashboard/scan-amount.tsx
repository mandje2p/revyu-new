"use client";

import { useEffect } from "react";
import { Delete, Gift, Wallet } from "lucide-react";
import type { Member } from "./data";
import { useDashboard, type Program } from "./store";
import { euros, formatCredit, pointRewards } from "@/lib/purchases";
import { cn } from "@/lib/utils";

// Points and Cashback at the counter: the amount is typed first on a keypad under the camera,
// then the scanned card is credited at once (like a card terminal). A card scanned with no amount
// opens the customer, for the gift or the cagnotte.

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

/** The amount of the purchase and its keypad (a computer's keyboard works too). `hint`: what it will earn. */
export function AmountPad({ value, onChange, hint }: { value: string; onChange: (next: string) => void; hint?: string }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const key = /^\d$/.test(e.key) ? e.key : e.key === "," || e.key === "." ? "," : e.key === "Backspace" ? "del" : null;
      if (!key) return;
      e.preventDefault();
      onChange(press(value, key));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [value, onChange]);

  return (
    <div className="mt-[12px] rounded-[20px] bg-panel p-[12px]">
      <div className="rounded-[16px] bg-cream px-[14px] py-[10px] text-center">
        <p className="text-[11px] font-bold tracking-[0.12em] text-ink/50 uppercase">Montant de l’achat</p>
        <p className={cn("font-heading text-[40px] leading-[46px] tabular-nums", !value && "text-ink/25")}>{value || "0"} €</p>
        <p className="min-h-[18px] text-[13px] font-semibold text-olive-dark">{value ? hint : "Tapez le montant, puis scannez la carte"}</p>
      </div>
      <div className="mt-[8px] grid grid-cols-3 gap-[6px]" role="group" aria-label="Clavier du montant">
        {KEYS.map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => onChange(press(value, k))}
            aria-label={k === "del" ? "Effacer" : k}
            className="flex h-[50px] items-center justify-center rounded-[14px] bg-cream font-heading text-[22px] active:bg-tile"
          >
            {k === "del" ? <Delete className="size-[20px]" /> : k}
          </button>
        ))}
      </div>
    </div>
  );
}

/** A Points or Cashback customer scanned without an amount: their balance, the gift or the cagnotte. */
export function PurchaseCustomer({ member, program, onDone, onClose }: { member: Member; program: Program; onDone: (done: AmountDone) => void; onClose: () => void }) {
  const { spendBalance, balance } = useDashboard();
  const points = program.type === "Points";
  const paused = program.status === "En pause";
  const held = balance(member.id);
  const unit = (n: number) => formatCredit(program.type, n);
  // The best gift the points already pay for, if any.
  const gift = points ? [...pointRewards(program)].reverse().find((r) => held >= r.cost) : undefined;

  return (
    <div>
      <p className="text-[14px] text-ink/60">
        {points ? "Points" : "Cagnotte"} : <span className="font-semibold text-ink">{unit(held)}</span>
      </p>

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

      {!points && held > 0 && (
        <button
          type="button"
          disabled={paused}
          onClick={() => {
            spendBalance(member.id, held);
            onDone({ title: `−${euros(held)}`, detail: "Cagnotte utilisée" });
          }}
          className="mt-[10px] flex h-[50px] w-full items-center justify-center gap-[6px] rounded-[14px] bg-gold text-[15px] font-semibold text-ink disabled:opacity-50"
        >
          <Wallet className="size-[17px]" /> Utiliser la cagnotte ({euros(held)})
        </button>
      )}

      {!gift && !(!points && held > 0) && (
        <p className="mt-[8px] text-[13px] text-ink/60">Pour ajouter {points ? "des points" : "du cashback"}, tapez le montant puis scannez la carte.</p>
      )}

      <button type="button" onClick={onClose} className="mt-[10px] h-[44px] w-full rounded-[14px] bg-cream text-[14px] font-semibold">
        Client suivant
      </button>
    </div>
  );
}
