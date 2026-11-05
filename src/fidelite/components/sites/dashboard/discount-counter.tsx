"use client";

import { useState, type FormEvent } from "react";
import { Tag } from "lucide-react";
import type { Member } from "./data";
import { useDashboard, type Program } from "./store";
import { discountOn, euros, parseEuros } from "@/lib/purchases";
import { cn } from "@/lib/utils";

// Counter action for a Réduction programme (scanner page and customer page): type the purchase
// amount and the discount is applied — the friend's first purchase, the VIP perk or a voucher
// may give a better one. Nothing is collected: the discount applies on every purchase.
export function DiscountCounter({ member, program, className }: { member: Member; program: Program; className?: string }) {
  const { addDiscountPurchase, vouchers, events } = useDashboard();
  const [amount, setAmount] = useState("");
  const [useVoucher, setUseVoucher] = useState(false);
  const paused = program.status === "En pause";
  const cents = parseEuros(amount);
  const held = vouchers(member.id);
  const { rate, reason, off } = discountOn(program, member, events, useVoucher && held.length > 0);
  const discount = cents ? off(cents) : 0;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!cents || paused) return;
    addDiscountPurchase(member.id, cents, useVoucher && held.length > 0);
    setAmount("");
    setUseVoucher(false);
  };

  return (
    <form onSubmit={submit} className={cn("rounded-[16px] bg-card2 p-[12px]", className)}>
      <div className="mb-[12px] flex items-end justify-between gap-[10px]">
        <div>
          <p className="text-[11px] font-bold tracking-[0.12em] text-ink/50 uppercase">Réduction</p>
          <p className="font-heading text-[32px] leading-[36px]">−{rate} %</p>
        </div>
        <div className="flex flex-col items-end gap-[4px] text-right">
          <span className="rounded-full bg-cream px-[9px] py-[3px] text-[12px] font-semibold">−{program.stampsGoal} % sur chaque achat</span>
          {reason && <span className="rounded-full bg-gold/25 px-[9px] py-[3px] text-[11.5px] font-semibold text-ink/80">{reason}</span>}
        </div>
      </div>

      {held.length > 0 && (
        <label className="mb-[10px] flex cursor-pointer items-center gap-[10px] rounded-[14px] bg-cream px-[12px] py-[10px]">
          <input type="checkbox" checked={useVoucher} onChange={(e) => setUseVoucher(e.target.checked)} className="size-[17px] accent-[#7b1f1f]" />
          <span className="flex-1 text-[13.5px] font-semibold">
            🎟️ Utiliser son bon de −{held[0]} %
            {held.length > 1 && <span className="font-normal text-ink/55"> ({held.length} bons)</span>}
          </span>
        </label>
      )}

      <label className="flex h-[52px] items-center gap-[8px] rounded-[14px] bg-cream px-[14px] focus-within:ring-2 focus-within:ring-bordeaux/40">
        <span className="text-[13px] font-semibold whitespace-nowrap text-ink/55">Montant de l’achat</span>
        <input
          inputMode="decimal"
          value={amount}
          onChange={(e) => setAmount(e.target.value.replace(/[^\d,.]/g, ""))}
          placeholder="0,00"
          aria-label="Montant de l’achat en euros"
          className="min-w-0 flex-1 bg-transparent text-right font-heading text-[24px] outline-none placeholder:text-ink/25"
        />
        <span className="font-heading text-[20px] text-ink/50">€</span>
      </label>
      <p className="mt-[6px] min-h-[18px] text-[12.5px] text-ink/60">
        {cents ? `Remise −${euros(discount)} · à payer ${euros(cents - discount)}` : "Tapez le montant pour calculer la remise."}
      </p>
      <button
        disabled={paused || !cents}
        className="mt-[6px] flex h-[48px] w-full items-center justify-center gap-[6px] rounded-[14px] bg-bordeaux text-[15px] font-semibold text-cream disabled:bg-ink/15 disabled:text-ink/45"
      >
        <Tag className="size-[17px]" /> Appliquer la réduction
      </button>
    </form>
  );
}
