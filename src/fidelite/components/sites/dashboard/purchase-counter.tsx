"use client";

import { useState, type FormEvent } from "react";
import { Euro, Gift, Wallet } from "lucide-react";
import type { Member } from "./data";
import { useDashboard, type Program } from "./store";
import { Segmented } from "./ui";
import { balanceName, boostEnd, earning, euros, formatCredit, parseEuros } from "@/lib/purchases";
import { cn } from "@/lib/utils";

// Counter actions for a Cashback or Points programme (scanner page and customer page): type the
// purchase amount to add to the balance, then spend the cagnotte or exchange points for the gift.
export function PurchaseCounter({ member, program, className }: { member: Member; program: Program; className?: string }) {
  const { addPurchase, spendBalance, balance, events } = useDashboard();
  const points = program.type === "Points";
  const [mode, setMode] = useState<"purchase" | "spend">("purchase");
  const [amount, setAmount] = useState("");
  const paused = program.status === "En pause";
  const held = balance(member.id);
  const goal = program.stampsGoal;
  const cents = parseEuros(amount);
  const { earn, label, boosted, vipDouble } = earning(program, member, events, new Date().toISOString());
  const boostUntil = boosted ? boostEnd(program, member) : null;
  const tooMuch = !points && mode === "spend" && cents !== null && cents > held;
  const unit = (n: number) => formatCredit(program.type, n);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (paused) return;
    if (mode === "spend" && points) {
      if (held >= goal) spendBalance(member.id, goal);
      return;
    }
    if (!cents || tooMuch) return;
    if (mode === "purchase") addPurchase(member.id, cents);
    else spendBalance(member.id, cents);
    setAmount("");
  };

  return (
    <div className={cn("rounded-[16px] bg-card2 p-[12px]", className)}>
      <div className="mb-[12px] flex items-end justify-between gap-[10px]">
        <div>
          <p className="text-[11px] font-bold tracking-[0.12em] text-ink/50 uppercase">{balanceName(program.type)}</p>
          <p className="font-heading text-[32px] leading-[36px]">{unit(held)}</p>
        </div>
        <div className="flex flex-col items-end gap-[4px] text-right">
          <span className="rounded-full bg-cream px-[9px] py-[3px] text-[12px] font-semibold">{label}</span>
          {boostUntil && (
            <span className="rounded-full bg-gold/25 px-[9px] py-[3px] text-[11.5px] font-semibold text-ink/80">
              {points ? "Points doublés" : "Taux parrainage"} jusqu’au {boostUntil.toLocaleDateString("fr-FR", { day: "numeric", month: "short" })}
            </span>
          )}
          {vipDouble && <span className="rounded-full bg-gold/25 px-[9px] py-[3px] text-[11.5px] font-semibold text-ink/80">⭐ {points ? "Points doublés" : "Cashback doublé"} VIP</span>}
        </div>
      </div>

      <Segmented
        className="mb-[10px] bg-tile/60"
        value={mode}
        onChange={(v) => {
          setMode(v);
          setAmount(v === "spend" && held && !points ? (held / 100).toFixed(2).replace(".", ",") : "");
        }}
        options={[
          { value: "purchase", label: "Achat" },
          { value: "spend", label: points ? "Échanger un cadeau" : "Utiliser la cagnotte" },
        ]}
      />

      <form onSubmit={submit}>
        {mode === "spend" && points ? (
          <div className="rounded-[14px] bg-cream p-[12px]">
            <div className="mb-[8px] flex items-baseline justify-between text-[13px] font-semibold">
              <span>Palier du cadeau</span>
              <span>
                {Math.min(held, goal).toLocaleString("fr-FR")} / {unit(goal)}
              </span>
            </div>
            <div className="h-[8px] overflow-hidden rounded-full bg-tile">
              <div className="h-full rounded-full bg-gold transition-[width]" style={{ width: `${Math.min(100, (held / goal) * 100)}%` }} />
            </div>
            <p className={cn("mt-[8px] text-[12.5px]", held >= goal ? "font-semibold text-olive-dark" : "text-ink/60")}>
              {held >= goal ? "Palier atteint 🎁 — le cadeau peut être offert." : `Encore ${unit(goal - held)} avant le cadeau.`}
            </p>
          </div>
        ) : (
          <>
            <label className="flex h-[52px] items-center gap-[8px] rounded-[14px] bg-cream px-[14px] focus-within:ring-2 focus-within:ring-bordeaux/40">
              <span className="text-[13px] font-semibold whitespace-nowrap text-ink/55">{mode === "purchase" ? "Montant de l’achat" : "Montant utilisé"}</span>
              <input
                inputMode="decimal"
                value={amount}
                onChange={(e) => setAmount(e.target.value.replace(/[^\d,.]/g, ""))}
                placeholder="0,00"
                aria-label={mode === "purchase" ? "Montant de l’achat en euros" : "Montant utilisé en euros"}
                className="min-w-0 flex-1 bg-transparent text-right font-heading text-[24px] outline-none placeholder:text-ink/25"
              />
              <span className="font-heading text-[20px] text-ink/50">€</span>
            </label>
            <p className={cn("mt-[6px] min-h-[18px] text-[12.5px]", tooMuch ? "font-semibold text-bordeaux" : "text-ink/60")}>
              {mode === "purchase"
                ? cents
                  ? `+${unit(earn(cents))}${points ? "" : " dans la cagnotte"}`
                  : points
                    ? "Le client gagne des points à chaque euro dépensé."
                    : "Le client gagne un pourcentage de chaque achat."
                : tooMuch
                  ? `La cagnotte ne contient que ${euros(held)}.`
                  : held
                    ? "Déduisez ce montant du prix à payer."
                    : "La cagnotte est vide pour l’instant."}
            </p>
          </>
        )}
        <button
          disabled={paused || (mode === "spend" && points ? held < goal : !cents || tooMuch)}
          className={cn(
            "mt-[6px] flex h-[48px] w-full items-center justify-center gap-[6px] rounded-[14px] text-[15px] font-semibold disabled:bg-ink/15 disabled:text-ink/45",
            mode === "purchase" ? "bg-bordeaux text-cream" : "bg-gold text-ink",
          )}
        >
          {mode === "purchase" ? <Euro className="size-[17px]" /> : points ? <Gift className="size-[17px]" /> : <Wallet className="size-[17px]" />}
          {mode === "purchase"
            ? "Enregistrer l’achat"
            : points
              ? `Échanger ${unit(goal)} contre le cadeau`
              : cents
                ? `Utiliser ${euros(Math.min(cents, held))}`
                : "Utiliser la cagnotte"}
        </button>
      </form>
    </div>
  );
}
