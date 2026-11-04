"use client";

import Link from "next/link";
import { Plus } from "lucide-react";
import { Panel } from "@/components/sites/dashboard/ui";
import { cn } from "@/lib/utils";

/** Shown in place of a programme-based screen while the account has no programme. */
export function NoProgram({ text, className }: { text: string; className?: string }) {
  return (
    <Panel className={cn("flex flex-col items-center justify-center gap-[10px] py-[48px] text-center", className)}>
      <p className="font-heading text-[22px]">Aucun programme</p>
      <p className="max-w-[360px] text-[13px] text-ink/60">{text}</p>
      <Link
        href="/programmes/nouveau"
        className="flex h-[36px] items-center gap-[6px] rounded-[11px] bg-bordeaux px-[14px] text-[13px] font-semibold text-cream"
      >
        <Plus className="size-[14px]" /> Créer mon premier programme
      </Link>
    </Panel>
  );
}
