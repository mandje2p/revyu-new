import { useEffect, useState } from "react";
import { useAuth } from "./useAuth";
import { db, isDbConfigured } from "../lib/dbClient";
import { getPlanBadge, loadBillingSnapshot, type BillingPlanBadge } from "../lib/billing";

// Une seule lecture par compte et par session d'onglet (partagée entre le menu et les pages).
const cache = new Map<string, Promise<BillingPlanBadge | null>>();

/**
 * Formule du compte connecté : « Essai », « Starter » ou « Pro » (null tant que ce n'est pas chargé
 * ou sans abonnement exploitable).
 */
export function usePlanTier(): { badge: BillingPlanBadge | null; isLoading: boolean } {
  const { user } = useAuth();
  const [badge, setBadge] = useState<BillingPlanBadge | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (!user || !isDbConfigured || !db) {
      setIsLoading(false);
      return;
    }
    let cancelled = false;
    if (!cache.has(user.id)) {
      cache.set(
        user.id,
        loadBillingSnapshot(db, user as never)
          .then((snapshot) => getPlanBadge(snapshot))
          .catch(() => null),
      );
    }
    cache.get(user.id)!.then((next) => {
      if (cancelled) return;
      setBadge(next);
      setIsLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [user]);

  return { badge, isLoading };
}
