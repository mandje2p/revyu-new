import { cn } from "../lib/utils";

type BrandLogoProps = {
  domain: string;
  alt: string;
  className?: string;
};

export const BrandLogo = ({ domain, alt, className }: BrandLogoProps): JSX.Element => {
  const src = `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=64`;

  return (
    <img
      src={src}
      alt={alt}
      className={cn("w-4 h-4", className)}
      referrerPolicy="no-referrer"
      loading="lazy"
    />
  );
};
