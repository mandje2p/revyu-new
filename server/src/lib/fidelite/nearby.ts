import type { Business, Program } from "./members.js";

/**
 * « À proximité » sur l'écran verrouillé : Apple Wallet propose la carte quand le client passe près
 * d'un des lieux de la carte (`locations` du pass.json). Le commerce n'enregistre qu'une adresse :
 * on la convertit en coordonnées avec la Base Adresse Nationale (service public, sans clé, France).
 */

const DEFAULT_MESSAGE = "Vous êtes tout près ! Votre carte de fidélité est prête, vos avantages vous attendent.";
type Point = { latitude: number; longitude: number };
type NearbySlot = { from?: string; to?: string; message?: string };
type NearbyAutomation = { enabled?: boolean; message?: string; slots?: NearbySlot[] };

const cache = new Map<string, Point | null>();

/** Adresse → coordonnées (null si introuvable ou hors de France). Mémorisé par instance. */
export async function geocode(business: Pick<Business, "address" | "city" | "country">): Promise<Point | null> {
  // « Allée H 15, 62950 Noyelles-Godault, France » : sans le pays, et la ville seulement si elle manque.
  const address = (business.address ?? "").replace(/,?\s*france\s*$/i, "").trim();
  const city = (business.city ?? "").trim();
  const q = address.toLowerCase().includes(city.toLowerCase()) ? address : `${address} ${city}`.trim();
  const country = (business.country ?? "").trim().toLowerCase();
  if (q.length < 3 || (country && !["france", "fr"].includes(country))) return null;
  if (cache.has(q)) return cache.get(q)!;
  try {
    const res = await fetch(`https://api-adresse.data.gouv.fr/search/?limit=1&q=${encodeURIComponent(q)}`, { signal: AbortSignal.timeout(2500) });
    if (!res.ok) return null; // pas mémorisé : on réessaiera
    const json = (await res.json()) as { features?: { geometry?: { coordinates?: [number, number] }; properties?: { score?: number; type?: string } }[] };
    const f = json.features?.[0];
    const c = f?.geometry?.coordinates;
    // Seulement une adresse précise : le centre de la ville déclencherait la carte au mauvais endroit.
    const precise = ["housenumber", "street", "locality"].includes(f?.properties?.type ?? "") && (f?.properties?.score ?? 0) >= 0.5;
    const point = c && precise ? { longitude: c[0], latitude: c[1] } : null;
    cache.set(q, point);
    return point;
  } catch {
    return null;
  }
}

const minutes = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + (m || 0);
};
/** Heure de Paris (« 14:05 » → minutes), là où sont les commerces ; le serveur, lui, tourne en UTC. */
function parisMinutes(now: Date) {
  const [h, m] = new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(now).split(":").map(Number);
  return h * 60 + m;
}

/**
 * Réglage « À proximité » du programme (activé par défaut, comme sur le tableau de bord), avec le message
 * du moment : celui du créneau horaire en cours, sinon le message par défaut (même règle que nearbyMessageAt
 * côté tableau de bord). Apple ne garde qu'un message par carte : on renvoie la carte à chaque changement.
 */
export function nearbySettings(program: Program, now = new Date()) {
  const a = (program as { automations?: { nearby?: NearbyAutomation } }).automations?.nearby;
  const at = parisMinutes(now);
  const slot = (Array.isArray(a?.slots) ? a.slots : []).find(
    (x) => typeof x?.from === "string" && typeof x?.to === "string" && x.from && x.to && minutes(x.from) <= at && at < minutes(x.to) && x.message?.trim(),
  );
  return { enabled: a?.enabled !== false, message: slot?.message?.trim() || a?.message?.trim() || DEFAULT_MESSAGE };
}

/** Un programme a des messages selon l'heure : ses cartes changent toutes seules au fil de la journée. */
export const hasNearbySlots = (programs: Program[] | undefined) =>
  (programs ?? []).some((p) => {
    const a = (p as { automations?: { nearby?: NearbyAutomation } }).automations?.nearby;
    return a?.enabled !== false && Array.isArray(a?.slots) && a.slots.some((x) => x?.message?.trim());
  });

/** Champs `locations` du pass.json, ou rien si désactivé ou adresse introuvable. */
export async function passLocations(program: Program, business: Business | undefined, now = new Date()) {
  const { enabled, message } = nearbySettings(program, now);
  if (!enabled || !business) return {};
  const point = await geocode(business);
  if (!point) return {};
  const relevantText = message.replaceAll("{location}", business.name).slice(0, 156);
  // 100 m : le maximum d'Apple pour une carte de fidélité (seuls billets et cartes d'embarquement vont plus loin).
  return { locations: [{ ...point, relevantText }], maxDistance: 100 };
}
