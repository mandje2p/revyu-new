import { forwardRef, type AnchorHTMLAttributes } from "react";
import { Link as RouterLink } from "react-router-dom";

// Remplace next/link : même API (href, replace, scroll), servie par React Router sous /fidelite.

type Props = Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href"> & { href: string; replace?: boolean; scroll?: boolean; prefetch?: boolean };

const Link = forwardRef<HTMLAnchorElement, Props>(function Link({ href, replace, scroll: _scroll, prefetch: _prefetch, ...rest }, ref) {
  return <RouterLink ref={ref} to={href} replace={replace} {...rest} />;
});

export default Link;
