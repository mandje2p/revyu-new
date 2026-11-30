"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { Euro, Gift, Wallet } from "lucide-react";
import type { Member } from "./data";
import { useDashboard, type Program } from "./store";
import { Segmented } from "./ui";
import { balanceName, boostEnd, earning, euros, formatCredit, parseEuros, pointRewards } from "@/lib/purchases";
import { cn } from "@/lib/utils";

// Counter actions for a Cashback or Points programme (scanner page and customer page): type the
// purchase amount to add to the balance, then spend the cagnotte or exchange points for the gift.
/**
 * `onPurchase(earned, balance)`: called once a purchase is recorded (the scanner shows its green screen).
 * `autoFocus`: the amount field is ready to type in as soon as the card is scanned.
 */
export function PurchaseCounter({
  member,
  program,
  className,
  onPurchase,
  autoFocus = false,
}: {
  member: Member;
  program: Program;
  className?: string;
  onPurchase?: (earned: number, balance: number) => void;
  autoFocus?: boolean;
}) {
  const { addPurchase, spendBalance, balance, events } = useDashboard();
  const points = program.type === "Points";
  const [mode, setMode] = useState<"purchase" | "spend">("purchase");
  const [amount, setAmount] = useState("");
  const paused = program.status === "En pause";
  const held = balance(member.id);
  const rewards = points ? pointRewards(program) : [];
  const cents = parseEuros(amount);
  const { earn, label, boosted, vipDouble } = earning(program, member, events, new Date().toISOString());
  const boostUntil = boosted ? boostEnd(program, member) : null;
  const tooMuch = !points && mode === "spend" && cents !== null && cents > held;
  const unit = (n: number) => formatCredit(program.type, n);
  const amountInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (autoFocus) amountInput.current?.focus();
  }, [autoFocus, member.id]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (paused) return;
    if (mode === "spend" && points) return;
    if (!cents || tooMuch) return;
    if (mode === "purchase") {
      addPurchase(member.id, cents);
      onPurchase?.(earn(cents), held + earn(cents));
    } else spendBalance(member.id, cents);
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
          <div className="flex flex-col gap-[6px]">
            {rewards.map((r) => {
              const ready = held >= r.cost;
              return (
                <div key={r.id} className="rounded-[14px] bg-cream p-[10px]">
                  <div className="flex items-center gap-[10px]">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[14px] font-semibold">{r.name}</span>
                      <span className={cn("block text-[12px]", ready ? "font-semibold text-olive-dark" : "text-ink/55")}>
                        {ready ? `${unit(r.cost)} · disponible 🎁` : `${unit(r.cost)} · encore ${unit(r.cost - held)}`}
                      </span>
                    </span>
                    <button
                      type="button"
                      disabled={paused || !ready}
                      onClick={() => spendBalance(member.id, r.cost, r.name)}
                      className="flex h-[38px] shrink-0 items-center gap-[6px] rounded-[12px] bg-gold px-[12px] text-[13px] font-semibold text-ink disabled:bg-ink/15 disabled:text-ink/45"
                    >
                      <Gift className="size-[15px]" /> Échanger
                    </button>
                  </div>
                  <div className="mt-[8px] h-[5px] overflow-hidden rounded-full bg-tile">
                    <div className="h-full rounded-full bg-gold transition-[width]" style={{ width: `${Math.min(100, (held / r.cost) * 100)}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <>
            <label className="flex h-[52px] items-center gap-[8px] rounded-[14px] bg-cream px-[14px] focus-within:ring-2 focus-within:ring-bordeaux/40">
              <span className="text-[13px] font-semibold whitespace-nowrap text-ink/55">{mode === "purchase" ? "Montant de l’achat" : "Montant utilisé"}</span>
              <input
                ref={amountInput}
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
        {!(mode === "spend" && points) && (
        <button
          disabled={paused || !cents || tooMuch}
          className={cn(
            "mt-[6px] flex h-[48px] w-full items-center justify-center gap-[6px] rounded-[14px] text-[15px] font-semibold disabled:bg-ink/15 disabled:text-ink/45",
            mode === "purchase" ? "bg-bordeaux text-cream" : "bg-gold text-ink",
          )}
        >
          {mode === "purchase" ? <Euro className="size-[17px]" /> : <Wallet className="size-[17px]" />}
          {mode === "purchase"
            ? "Enregistrer l’achat"
            : cents
                ? `Utiliser ${euros(Math.min(cents, held))}`
                : "Utiliser la cagnotte"}
        </button>
        )}
      </form>
    </div>
  );
}
