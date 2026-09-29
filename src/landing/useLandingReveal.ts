import { useEffect, type RefObject } from "react";

const EASE = "cubic-bezier(.2,.7,.2,1)";

/**
 * Apparition au scroll des blocs `[data-anim]` (fondu + translateY 18px, 560 ms, 70 ms de décalage,
 * une seule fois) et remplissage des barres `[data-grow]` (scaleX, 900 ms, 300 ms + 100 ms par barre).
 * Rien n'est animé si l'utilisateur a demandé de réduire les animations.
 */
export function useLandingReveal(rootRef: RefObject<HTMLElement>): void {
  useEffect(() => {
    const root = rootRef.current;
    if (!root || typeof window === "undefined" || typeof IntersectionObserver === "undefined") return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;

    const elements = Array.from(root.querySelectorAll<HTMLElement>("[data-anim]"));
    elements.forEach((element) => element.classList.add("landing-hidden"));

    const observer = new IntersectionObserver(
      (entries) => {
        let index = 0;
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          const element = entry.target as HTMLElement;
          observer.unobserve(element);
          element.animate(
            [
              { opacity: 0, transform: "translateY(18px)" },
              { opacity: 1, transform: "none" },
            ],
            { duration: 560, delay: index++ * 70, easing: EASE, fill: "backwards" },
          );
          element.classList.remove("landing-hidden");
          element.querySelectorAll<HTMLElement>("[data-grow]").forEach((bar, barIndex) =>
            bar.animate([{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }], {
              duration: 900,
              delay: 300 + barIndex * 100,
              easing: EASE,
              fill: "backwards",
            }),
          );
        });
      },
      { threshold: 0.12 },
    );

    elements.forEach((element) => observer.observe(element));
    return () => {
      observer.disconnect();
      elements.forEach((element) => element.classList.remove("landing-hidden"));
    };
  }, [rootRef]);
}
