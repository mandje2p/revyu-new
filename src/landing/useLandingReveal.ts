import { useEffect, type RefObject } from "react";

const EASE = "cubic-bezier(.2,.7,.2,1)";
/** Léger dépassement (effet ressort) pour les éléments qui « sautent » en place. */
const SPRING = "cubic-bezier(.34,1.56,.64,1)";

/** Variantes d'apparition, choisies via `data-anim="…"` (vide = montée douce). */
const VARIANTS: Record<string, Keyframe[]> = {
  up: [
    { opacity: 0, transform: "translateY(28px)", filter: "blur(6px)" },
    { opacity: 1, transform: "none", filter: "blur(0)" },
  ],
  left: [
    { opacity: 0, transform: "translateX(-40px)", filter: "blur(6px)" },
    { opacity: 1, transform: "none", filter: "blur(0)" },
  ],
  right: [
    { opacity: 0, transform: "translateX(40px)", filter: "blur(6px)" },
    { opacity: 1, transform: "none", filter: "blur(0)" },
  ],
  rise: [
    { opacity: 0, transform: "translateY(56px) rotate(-3deg) scale(.94)" },
    { opacity: 1, transform: "none" },
  ],
  zoom: [
    { opacity: 0, transform: "scale(.92)", filter: "blur(8px)" },
    { opacity: 1, transform: "none", filter: "blur(0)" },
  ],
};

/** Enfants `[data-anim-child="…"]` : animés en cascade quand leur bloc parent apparaît. */
const CHILD_VARIANTS: Record<string, Keyframe[]> = {
  rise: [
    { opacity: 0, transform: "translateY(48px) rotate(-3deg) scale(.94)" },
    { opacity: 1, transform: "none" },
  ],
  word: [
    { opacity: 0, transform: "translateY(0.45em) rotate(4deg)", filter: "blur(4px)" },
    { opacity: 1, transform: "none", filter: "blur(0)" },
  ],
  slide: [
    { opacity: 0, transform: "translateX(36px)" },
    { opacity: 1, transform: "none" },
  ],
  pop: [
    { opacity: 0, transform: "scale(.4)" },
    { opacity: 1, transform: "none" },
  ],
};

function countUp(element: HTMLElement, delay: number): void {
  const target = Number(element.dataset.count);
  if (!Number.isFinite(target)) return;
  const duration = 1200;
  element.textContent = "0";
  const start = performance.now() + delay;
  const tick = (now: number) => {
    const progress = Math.min(1, Math.max(0, (now - start) / duration));
    element.textContent = String(Math.round(target * (1 - Math.pow(1 - progress, 3))));
    if (progress < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

/**
 * Apparition au scroll (une seule fois) :
 * - blocs `[data-anim]` (variantes up / left / right / rise / zoom, 110 ms de décalage entre blocs visibles ensemble) ;
 * - enfants `[data-anim-child]` en cascade dans leur bloc ;
 * - barres `[data-grow]` (scaleX) et compteurs `[data-count]` ;
 * - classe `landing-in` posée sur le bloc (animations CSS qui démarrent à l'apparition).
 * Rien n'est animé si l'utilisateur a demandé de réduire les animations.
 */
export function useLandingReveal(rootRef: RefObject<HTMLElement>): void {
  useEffect(() => {
    const root = rootRef.current;
    if (!root || typeof window === "undefined" || typeof IntersectionObserver === "undefined") return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      root.querySelectorAll<HTMLElement>("[data-anim]").forEach((element) => element.classList.add("landing-in"));
      return;
    }

    const elements = Array.from(root.querySelectorAll<HTMLElement>("[data-anim]"));
    const children = Array.from(root.querySelectorAll<HTMLElement>("[data-anim-child]"));
    elements.forEach((element) => element.classList.add("landing-hidden"));
    children.forEach((child) => child.classList.add("landing-hidden"));

    const observer = new IntersectionObserver(
      (entries) => {
        let index = 0;
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          const element = entry.target as HTMLElement;
          observer.unobserve(element);
          const variant = element.dataset.anim || "up";
          const delay = index++ * 110;
          element.animate(VARIANTS[variant] ?? VARIANTS.up, {
            duration: variant === "rise" ? 800 : 700,
            delay,
            easing: variant === "rise" ? SPRING : EASE,
            fill: "backwards",
          });
          element.classList.remove("landing-hidden");
          element.classList.add("landing-in");

          element.querySelectorAll<HTMLElement>("[data-anim-child]").forEach((child, childIndex) => {
            const kind = child.dataset.animChild || "rise";
            const step = kind === "word" ? 55 : 110;
            child.animate(CHILD_VARIANTS[kind] ?? CHILD_VARIANTS.rise, {
              duration: kind === "word" ? 620 : 760,
              delay: delay + 120 + childIndex * step,
              easing: kind === "word" ? EASE : SPRING,
              fill: "backwards",
            });
            child.classList.remove("landing-hidden");
          });
          element.querySelectorAll<HTMLElement>("[data-grow]").forEach((bar, barIndex) =>
            bar.animate([{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }], {
              duration: 1100,
              delay: delay + 300 + barIndex * 120,
              easing: EASE,
              fill: "backwards",
            }),
          );
          element.querySelectorAll<HTMLElement>("[data-count]").forEach((counter, counterIndex) => countUp(counter, delay + 300 + counterIndex * 120));
        });
      },
      // Déclenchement quand le bloc est vraiment entré dans l'écran (pas dès son premier pixel) :
      // les éléments se révèlent au fil du scroll, pas tous d'un coup.
      { threshold: 0.2, rootMargin: "0px 0px -12% 0px" },
    );

    elements.forEach((element) => observer.observe(element));
    return () => {
      observer.disconnect();
      elements.forEach((element) => element.classList.remove("landing-hidden"));
      children.forEach((child) => child.classList.remove("landing-hidden"));
    };
  }, [rootRef]);
}
