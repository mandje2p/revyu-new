import { useEffect, useState } from "react";
import { useAuth } from "./useAuth";
import { db, isDbConfigured } from "../lib/dbClient";
import { getStoredToken } from "../lib/apiClient";
import { loadBillingSnapshot, resolveBillingAccessState, syncCheckoutSession, type BillingSnapshot } from "../lib/billing";

// Une lecture par compte et par chargement de l'app (un paiement Stripe recharge la page au retour).
const cache = new Map<string, Promise<BillingSnapshot | null>>();

/**
 * Abonnement du compte, relu chez Stripe quand il le faut : au retour de Stripe Checkout (`?session_id=`)
 * et quand le compte paraît bloqué (essai expiré, abonnement inactif). Ainsi un paiement ou un changement de
 * formule débloque l'app tout de suite, même si le webhook Stripe n'est pas encore arrivé (ou n'arrive pas).
 */
async function loadFreshSnapshot(user: { id: string }): Promise<BillingSnapshot | null> {
  if (!db) return null;
  const snapshot = await loadBillingSnapshot(db, user as never).catch(() => null);
  const sessionId = new URLSearchParams(window.location.search).get("session_id");
  const looksBlocked = snapshot ? resolveBillingAccessState(snapshot).isReadOnlyAccess && snapshot.subscriptionStatus !== "" : false;
  const token = getStoredToken();
  if (!token || (!sessionId && !looksBlocked)) return snapshot;
  const synced = await syncCheckoutSession(token, sessionId).catch(() => false);
  return synced ? loadBillingSnapshot(db, user as never).catch(() => snapshot) : snapshot;
}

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
      cache.set(user.id, loadFreshSnapshot(user));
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
