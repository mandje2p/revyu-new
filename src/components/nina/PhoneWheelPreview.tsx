import { useState } from "react";
import type { AdminGameSnapshot } from "../../lib/adminGame";
import { WheelSpinPreview } from "./WheelSpinPreview";

type Props = {
  snapshot: AdminGameSnapshot | null;
  logoDataUrl: string | null;
  placeName: string | null;
};

/** Maquette de téléphone de la page de jeu : le bouton « Jouer » fait tourner la roue (aucun tirage enregistré). */
export const PhoneWheelPreview = ({ snapshot, logoDataUrl, placeName }: Props): JSX.Element => {
  const [spinSignal, setSpinSignal] = useState(0);
  return (
    <div className="w-[230px] rounded-[38px] bg-nina-ink p-2.5">
      <div className="flex min-h-[420px] flex-col items-center rounded-[30px] bg-nina-field px-4 pb-4 pt-5">
        <div className="flex min-w-0 max-w-full items-center gap-2">
          {logoDataUrl ? (
            <img src={logoDataUrl} alt="" className="h-7 w-7 shrink-0 rounded-full bg-nina-card object-contain" />
          ) : (
            <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-nina-bordeaux font-display text-[14px] text-nina-card">N</span>
          )}
          <span className="truncate font-display text-[16px]">{placeName || "Votre établissement"}</span>
        </div>
        <div className="mt-4 text-center font-display text-[18px] leading-tight">Tournez la roue et gagnez</div>
        <div className="mt-3 w-full">
          <WheelSpinPreview snapshot={snapshot} logoDataUrl={logoDataUrl} size={190} showSpinButton={false} spinSignal={spinSignal} />
        </div>
        <button
          type="button"
          onClick={() => setSpinSignal((value) => value + 1)}
          className="mt-auto flex h-11 w-full items-center justify-center rounded-full bg-nina-bordeaux text-[14px] font-bold text-nina-card transition-colors hover:bg-nina-bordeaux-hover active:scale-[0.98]"
        >
          Jouer
        </button>
      </div>
    </div>
  );
};
