import { useEffect, useState } from "react";
import { useAuth } from "./useAuth";
import { db, isDbConfigured } from "../lib/dbClient";
import { loadBillingSnapshot, resolveBillingAccessState, type BillingSnapshot } from "../lib/billing";

// Une lecture par compte et par chargement de l'app (un paiement Stripe recharge la page au retour).
const cache = new Map<string, Promise<BillingSnapshot | null>>();

/**
 * Accès du compte connecté : `isTrialExpired` est vrai quand l'essai ou la formule « Test »
 * est arrivé à échéance sans paiement (l'app est alors bloquée jusqu'au paiement).
 */
export function useBillingAccess(): { snapshot: BillingSnapshot | null; isTrialExpired: boolean; isLoading: boolean } {
  const { user } = useAuth();
  const [snapshot, setSnapshot] = useState<BillingSnapshot | null>(null);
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
        loadBillingSnapshot(db, user as never).catch(() => null),
      );
    }
    cache.get(user.id)!.then((next) => {
      if (cancelled) return;
      setSnapshot(next);
      setIsLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [user]);

  // Recalculé à chaque rendu : l'échéance peut tomber pendant que l'app est ouverte.
  const isTrialExpired = snapshot ? resolveBillingAccessState(snapshot).isTrialExpired : false;
  return { snapshot, isTrialExpired, isLoading };
}
