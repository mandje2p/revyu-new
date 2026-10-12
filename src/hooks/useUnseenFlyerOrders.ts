import { useEffect, useState } from "react";
import { FLYER_ORDERS_SEEN_EVENT, fetchUnseenFlyerOrdersCount } from "../lib/adminApi";

const REFRESH_MS = 60_000;

/** Nombre de commandes de supports pas encore vues par le super admin (pastille du menu). */
export function useUnseenFlyerOrders(enabled: boolean): number {
  const [count, setCount] = useState(0);
  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    const load = () =>
      fetchUnseenFlyerOrdersCount()
        .then((next) => !cancelled && setCount(next))
        .catch(() => null);
    load();
    const timer = window.setInterval(load, REFRESH_MS);
    window.addEventListener(FLYER_ORDERS_SEEN_EVENT, load);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
      window.removeEventListener(FLYER_ORDERS_SEEN_EVENT, load);
    };
  }, [enabled]);
  return count;
}
