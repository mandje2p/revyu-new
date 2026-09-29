import type { ReactNode } from "react";

/** Carte centrée (fond crème plein, bordure bordeaux) pour les écrans d'authentification simples. */
export const AuthCard = ({ title, children }: { title: string; children: ReactNode }): JSX.Element => (
  <div className="flex min-h-screen w-full items-center justify-center px-4 py-8 text-black" style={{ minHeight: "100dvh", backgroundColor: "#F4E7D7" }}>
    <div className="w-full max-w-md rounded-[18px] border-2 p-6 text-center" style={{ borderColor: "#791F1D", backgroundColor: "#FDF1E5" }}>
      <img src="/icons/ninalogo-head.png" alt="Nina" className="mx-auto h-14 w-14 object-contain" />
      <h1 className="mt-3 text-[24px] font-bold leading-tight">{title}</h1>
      <div className="mt-3 space-y-4 text-[14px]">{children}</div>
    </div>
  </div>
);

export const authPrimaryButtonClass =
  "inline-flex w-full items-center justify-center rounded-[14px] px-5 py-3 text-[14px] font-semibold text-white disabled:opacity-60";
export const authSecondaryButtonClass =
  "inline-flex w-full items-center justify-center rounded-[14px] border-2 px-5 py-3 text-[14px] font-semibold disabled:opacity-60";
