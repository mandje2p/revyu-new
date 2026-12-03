/**
 * À COPIER DANS L'APP NINA (par le propriétaire de Nina) — pastille « Nina | Fidélité », côté Nina.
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
  const tab = (key: "nina" | "fidelite", label: string) => (
    <button
      type="button"
      role="tab"
      aria-selected={on === key}
      onClick={key === "fidelite" ? go : undefined}
      style={{
        position: "relative",
        zIndex: 1,
        height: 38,
        padding: "0 16px",
        border: 0,
        borderRadius: 999,
        background: "transparent",
        font: "600 14.5px/1 inherit",
        cursor: "pointer",
        color: on === key ? (key === "nina" ? "#fbf4eb" : "#201e1d") : "rgba(32,30,29,0.55)",
        transition: "color 0.3s",
      }}
    >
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
        {tab("nina", "Nina")}
        {tab("fidelite", "Fidélité")}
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
