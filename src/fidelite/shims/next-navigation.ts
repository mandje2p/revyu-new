import { useMemo } from "react";
import { useLocation, useNavigate, useParams as useRouterParams } from "react-router-dom";

// Remplace next/navigation (useRouter, usePathname, useParams, useSearchParams) par React Router.
// Les chemins restent ceux du projet d'origine (/dashboard, /scanner…) : le routeur ajoute /fidelite.

export function useRouter() {
  const navigate = useNavigate();
  return useMemo(
    () => ({
      push: (href: string) => navigate(href),
      replace: (href: string) => navigate(href, { replace: true }),
      back: () => navigate(-1),
      refresh: () => undefined,
      prefetch: () => undefined,
    }),
    [navigate],
  );
}

export const usePathname = (): string => useLocation().pathname;

export const useParams = <T extends Record<string, string>>(): T => useRouterParams() as T;

export function useSearchParams(): URLSearchParams {
  const { search } = useLocation();
  return useMemo(() => new URLSearchParams(search), [search]);
}
