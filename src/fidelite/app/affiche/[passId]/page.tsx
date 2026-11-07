"use client";

import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowLeft, Printer } from "lucide-react";
import { RealQr } from "@/components/sites/dashboard/qr-mock";
import { programRule, useDashboard } from "@/components/sites/dashboard/store";
import { publicUrl, withBase } from "@/lib/base-path";
import { NinaFideliteLogo } from "@/components/sites/dashboard/nina-logo";

// Printable A4 counter poster: a real QR code pointing at the program's
// sign-up page (/rejoindre/<passId>) on whatever address the site is served from.
export default function PosterPage() {
  const { passId } = useParams<{ passId: string }>();
  const { programs, businesses, hydrated } = useDashboard();
  const program = programs.find((p) => p.passId === passId);
  const biz = businesses.find((b) => b.id === program?.businessId);
  // The merchant's logo: this card's, or another card's of the same business.
  const logo = program?.design?.logo ?? programs.find((p) => p.businessId === program?.businessId && p.design?.logo)?.design?.logo;
  const [joinUrl, setJoinUrl] = useState("");

  useEffect(() => {
    setJoinUrl(publicUrl(`/rejoindre/${passId}`));
  }, [passId]);

  if (!hydrated) return null;
  if (!program) {
    return <p className="p-[40px] text-center text-ink/60">Ce programme n’existe pas ou plus.</p>;
  }

  return (
    <main className="min-h-screen bg-panel py-[24px] text-ink print:bg-white print:py-0">
      <div className="mx-auto mb-[16px] flex max-w-[600px] items-center justify-between px-[16px] print:hidden">
        <a href={withBase("/dashboard/loyalty")} className="flex items-center gap-[6px] text-[14px] font-semibold text-ink/70 hover:text-ink">
          <ArrowLeft className="size-[16px]" /> Retour
        </a>
        <button
          onClick={() => window.print()}
          className="flex h-[40px] items-center gap-[8px] rounded-[12px] bg-bordeaux px-[16px] text-[14px] font-semibold text-cream hover:bg-bordeaux/90"
        >
          <Printer className="size-[16px]" /> Imprimer / PDF
        </button>
      </div>

      <article className="relative mx-auto flex aspect-[210/297] w-full max-w-[600px] flex-col items-center justify-between rounded-[24px] bg-cream px-[48px] py-[48px] text-center shadow-xl print:max-w-none print:rounded-none print:shadow-none">
        {/* Nina signs the poster discreetly; the top belongs to the merchant. */}
        <div className="absolute top-[20px] left-[20px] flex h-[32px] items-center rounded-[13px] bg-bordeaux px-[9px] [print-color-adjust:exact]">
          <NinaFideliteLogo className="h-[20px]" />
        </div>

        {logo ? (
          <img src={logo} alt={biz?.name ?? ""} className="mt-[16px] h-[96px] max-w-[300px] object-contain" />
        ) : (
          <p className="mt-[16px] font-heading text-[34px] leading-[38px]">{biz?.name ?? "Carte de fidélité"}</p>
        )}

        <div>
          {logo && <p className="text-[15px] font-bold tracking-[0.14em] text-ink/55 uppercase">{biz?.name ?? "Carte de fidélité"}</p>}
          <h1 className="mt-[8px] font-heading text-[46px] leading-[50px]">Votre carte de fidélité</h1>
          <p className="mt-[10px] text-[19px] text-ink/70">
            {program.description || programRule(program)}
          </p>
        </div>

        <div className="rounded-[24px] bg-white p-[18px] shadow-md ring-4 ring-bordeaux [print-color-adjust:exact]">
          {joinUrl && <RealQr value={joinUrl} className="size-[230px]" />}
        </div>

        <div>
          <p className="font-heading text-[26px]">Scannez avec votre téléphone</p>
          <p className="mt-[6px] text-[15px] text-ink/60">Ouvrez l’appareil photo, visez le code : votre carte est prête en 10 secondes.</p>
          <p className="mt-[14px] font-mono text-[11px] break-all text-ink/40">{joinUrl}</p>
        </div>
      </article>
    </main>
  );
}
