import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { MenuIcon, XIcon } from "lucide-react";
import { getStoredToken, isTokenExpired } from "../../lib/apiClient";
import { landingLinks, nav } from "../content";
import { Logo } from "../Logo";

/** Session déjà ouverte sur cet appareil ? (lecture locale uniquement, aucun appel API). */
function hasActiveSession(): boolean {
  try {
    const token = getStoredToken();
    return Boolean(token) && !isTokenExpired(token as string);
  } catch {
    return false;
  }
}

const linkClass =
  "inline-flex h-[42px] items-center rounded-full px-4 text-[14px] font-semibold text-nina-tint transition-colors hover:bg-nina-card/10 hover:text-nina-card";

type LandingNavProps = {
  /** Préfixe des ancres (`/` depuis une page légale pour revenir aux sections de la landing). */
  anchorBase?: string;
};

export const LandingNav = ({ anchorBase = "" }: LandingNavProps): JSX.Element => {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isLoggedIn, setIsLoggedIn] = useState(false);

  useEffect(() => setIsLoggedIn(hasActiveSession()), []);

  const account = isLoggedIn ? { label: nav.app, to: landingLinks.app } : { label: nav.login, to: landingLinks.login };

  return (
    <nav aria-label="Navigation principale" className="sticky top-4 z-20 mx-auto max-w-[1240px]">
      <div className="flex h-[68px] items-center justify-between gap-2 rounded-full bg-nina-bordeaux pl-4 pr-2.5 text-nina-card sm:gap-4 sm:pl-5 sm:pr-3">
        <a href={`${anchorBase}#top`} aria-label="Nina, retour en haut de page" className="shrink-0">
          <Logo className="max-[419px]:hidden" />
          <Logo showName={false} className="min-[420px]:hidden" />
        </a>
        <div className="hidden flex-wrap items-center gap-1 md:flex">
          {nav.links.map((link) => (
            <a key={link.href} href={`${anchorBase}${link.href}`} className={linkClass}>
              {link.label}
            </a>
          ))}
        </div>
        <div className="flex items-center gap-1.5">
          <Link
            to={account.to}
            className="hidden h-11 items-center rounded-full bg-nina-card/[0.12] px-[18px] text-[14px] font-bold text-nina-card transition-colors hover:bg-nina-card/20 sm:inline-flex"
          >
            {account.label}
          </Link>
          <Link
            to={landingLinks.signup}
            className="landing-cta landing-wiggle inline-flex h-11 items-center whitespace-nowrap rounded-full bg-nina-card px-4 text-[14px] font-bold text-nina-bordeaux hover:bg-nina-bg max-[359px]:px-3 max-[359px]:text-[13px] sm:px-5"
          >
            {nav.cta}
          </Link>
          <button
            type="button"
            onClick={() => setIsMenuOpen((open) => !open)}
            aria-expanded={isMenuOpen}
            aria-controls="landing-mobile-menu"
            aria-label={isMenuOpen ? nav.closeMenu : nav.openMenu}
            className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-nina-card/[0.12] text-nina-card max-[359px]:h-10 max-[359px]:w-10 md:hidden"
          >
            {isMenuOpen ? <XIcon className="h-5 w-5" strokeWidth={2.75} /> : <MenuIcon className="h-5 w-5" strokeWidth={2.75} />}
          </button>
        </div>
      </div>

      {isMenuOpen ? (
        <div id="landing-mobile-menu" className="mt-2 flex flex-col gap-1 rounded-[28px] bg-nina-bordeaux p-3 md:hidden">
          {nav.links.map((link) => (
            <a key={link.href} href={`${anchorBase}${link.href}`} onClick={() => setIsMenuOpen(false)} className={`${linkClass} h-12 text-[16px]`}>
              {link.label}
            </a>
          ))}
          <Link to={account.to} className={`${linkClass} h-12 text-[16px] font-bold text-nina-card sm:hidden`}>
            {account.label}
          </Link>
        </div>
      ) : null}
    </nav>
  );
};
