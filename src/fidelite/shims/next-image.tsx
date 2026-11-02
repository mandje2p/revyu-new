import type { ImgHTMLAttributes } from "react";

// Remplace next/image par une image simple (les fichiers sont déjà à la bonne taille dans public/fidelite).

type Props = Omit<ImgHTMLAttributes<HTMLImageElement>, "src"> & { src: string | { src: string }; priority?: boolean; fill?: boolean; quality?: number };

export default function Image({ src, priority, fill: _fill, quality: _quality, alt = "", ...rest }: Props) {
  return <img src={typeof src === "string" ? src : src.src} alt={alt} loading={priority ? "eager" : "lazy"} decoding="async" {...rest} />;
}
