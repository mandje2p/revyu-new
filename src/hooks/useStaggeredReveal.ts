import type React from "react";

type RevealProps = { className: string; style: React.CSSProperties };

/**
 * Apparition décalée des blocs d'une page : fondu + translateY(14px → 0), 480 ms,
 * 50 ms de décalage entre blocs. Respecte `prefers-reduced-motion` (voir `nina.css`).
 *
 * Le Layout remonte la page à chaque changement de route, ce qui rejoue l'animation.
 *
 * @returns Une fonction `reveal(extraClassName?)` qui renvoie `className` + `style` pour le bloc suivant.
 * @example
 * const reveal = useStaggeredReveal();
 * <Card {...reveal("md:col-span-2")}>…</Card>
 */
export function useStaggeredReveal(): (extraClassName?: string) => RevealProps {
  let index = 0;
  return (extraClassName) => {
    const style = { "--nina-i": index++ } as React.CSSProperties;
    return { className: extraClassName ? `nina-reveal ${extraClassName}` : "nina-reveal", style };
  };
}
