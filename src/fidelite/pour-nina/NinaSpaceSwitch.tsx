/**
 * À COPIER DANS L'APP NINA (par le propriétaire de Nina) — pastille « ★ Avis | 🎁 Fidélité », côté Nina.
 * Même pastille et mêmes couleurs que dans Nina Fidélité (src/fidelite/components/sites/dashboard/space-switch.tsx) :
 * Nina en bordeaux, Fidélité en or. Aucune dépendance (React seul, styles en ligne).
 *
 * Utilisation : <NinaSpaceSwitch /> dans l'en-tête ou le menu de Nina, et <NinaSpaceArrival /> une fois
 * dans la mise en page de Nina (joue l'animation d'arrivée quand on revient de Fidélité).
 */
import { useEffect, useState, type MouseEvent } from "react";

const BORDEAUX = "#7b1f1f";
const GOLD = "#d99a2b";
const FIDELITE_URL = "/fidelite/dashboard?depuis=nina";
const EASE = "cubic-bezier(0.65, 0, 0.35, 1)";
// Icônes Lucide « star » et « gift » (24 × 24), dessinées ici pour n'ajouter aucune dépendance.
const StarIcon = () => (
  <svg aria-hidden width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.123 2.123 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.123 2.123 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.122 2.122 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.122 2.122 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.122 2.122 0 0 0 1.597-1.16z" />
  </svg>
);
const GiftIcon = () => (
  <svg aria-hidden width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="3" y="8" width="18" height="4" rx="1" />
    <path d="M12 8v13" />
    <path d="M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7" />
    <path d="M7.5 8a2.5 2.5 0 0 1 0-5A4.8 8 0 0 1 12 8a4.8 8 0 0 1 4.5-5 2.5 2.5 0 0 1 0 5" />
  </svg>
);
const reduced = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function NinaSpaceSwitch() {
  const [leaving, setLeaving] = useState<{ x: number; y: number } | null>(null);
  const [grown, setGrown] = useState(false);
  useEffect(() => {
    // Retour arrière depuis Fidélité : la page revient du cache, on enlève le cercle.
    const reset = (e: PageTransitionEvent) => e.persisted && (setLeaving(null), setGrown(false));
    window.addEventListener("pageshow", reset);
    return () => window.removeEventListener("pageshow", reset);
  }, []);
  const go = (e: MouseEvent) => {
    if (leaving) return;
    if (reduced()) return window.location.assign(FIDELITE_URL);
    setLeaving({ x: e.clientX, y: e.clientY });
    requestAnimationFrame(() => requestAnimationFrame(() => setGrown(true)));
    window.setTimeout(() => window.location.assign(FIDELITE_URL), 420);
  };
  const on = leaving ? "fidelite" : "nina";
  const tab = (key: "nina" | "fidelite", label: string, icon: JSX.Element) => (
    <button
      type="button"
      role="tab"
      aria-selected={on === key}
      onClick={key === "fidelite" ? go : undefined}
      style={{
        position: "relative",
        zIndex: 1,
        height: 38,
        padding: "0 15px",
        display: "flex",
        alignItems: "center",
        gap: 7,
        border: 0,
        borderRadius: 999,
        background: "transparent",
        font: "600 14.5px/1 inherit",
        cursor: "pointer",
        color: on === key ? (key === "nina" ? "#fbf4eb" : "#201e1d") : "rgba(32,30,29,0.55)",
        transition: "color 0.3s",
      }}
    >
      {icon}
      {label}
    </button>
  );
  return (
    <>
      <div role="tablist" aria-label="Espace" style={{ position: "relative", display: "inline-flex", padding: 4, borderRadius: 999, background: "rgba(230,210,184,0.7)" }}>
        {/* Le curseur coloré glisse d'un onglet à l'autre. */}
        <span
          aria-hidden
          style={{
            position: "absolute",
            top: 4,
            bottom: 4,
            left: 4,
            width: "calc(50% - 4px)",
            borderRadius: 999,
            background: on === "nina" ? BORDEAUX : GOLD,
            transform: on === "nina" ? "translateX(0)" : "translateX(100%)",
            transition: `transform 0.35s ${EASE}, background 0.35s`,
          }}
        />
        {tab("nina", "Avis", <StarIcon />)}
        {tab("fidelite", "Fidélité", <GiftIcon />)}
      </div>
      {leaving && (
        <div
          aria-hidden
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 200,
            background: GOLD,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            color: "#201e1d",
            fontSize: 34,
            clipPath: `circle(${grown ? "150vmax" : "0px"} at ${leaving.x}px ${leaving.y}px)`,
            transition: `clip-path 0.5s ${EASE}`,
          }}
        >
          Fidélité
        </div>
      )}
    </>
  );
}

/** Arrivée depuis Fidélité (`?depuis=fidelite`) : l'écran part de l'or, passe au bordeaux, puis s'ouvre. */
export function NinaSpaceArrival() {
  const [step, setStep] = useState<"off" | "gold" | "bordeaux" | "open">(() =>
    typeof window !== "undefined" && new URLSearchParams(window.location.search).get("depuis") === "fidelite" && !reduced() ? "gold" : "off",
  );
  useEffect(() => {
    const url = new URL(window.location.href);
    if (url.searchParams.has("depuis")) {
      url.searchParams.delete("depuis");
      window.history.replaceState(window.history.state, "", url);
    }
    if (step !== "gold") return;
    const a = window.setTimeout(() => setStep("bordeaux"), 30);
    const b = window.setTimeout(() => setStep("open"), 400);
    const c = window.setTimeout(() => setStep("off"), 1000);
    return () => [a, b, c].forEach(window.clearTimeout);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  if (step === "off") return null;
  return (
    <div
      aria-hidden
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 200,
        pointerEvents: "none",
        background: step === "gold" ? GOLD : BORDEAUX,
        clipPath: `circle(${step === "open" ? "0px" : "150vmax"} at 50% 40px)`,
        transition: `background 0.35s, clip-path 0.55s ${EASE}`,
      }}
    />
  );
}
