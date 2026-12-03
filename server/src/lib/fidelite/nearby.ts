import type { Business, Program } from "./members.js";

/**
 * « À proximité » sur l'écran verrouillé : Apple Wallet propose la carte quand le client passe près
 * d'un des lieux de la carte (`locations` du pass.json). Le commerce n'enregistre qu'une adresse :
 * on la convertit en coordonnées avec la Base Adresse Nationale (service public, sans clé, France).
 */

const DEFAULT_MESSAGE = "Vous êtes tout près ! Votre carte de fidélité est prête, vos avantages vous attendent.";
type Point = { latitude: number; longitude: number };
type NearbyAutomation = { enabled?: boolean; message?: string };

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

/** Réglage « À proximité » du programme (activé par défaut, comme sur le tableau de bord). */
export function nearbySettings(program: Program) {
  const a = (program as { automations?: { nearby?: NearbyAutomation } }).automations?.nearby;
  return { enabled: a?.enabled !== false, message: a?.message?.trim() || DEFAULT_MESSAGE };
}

/** Champs `locations` du pass.json, ou rien si désactivé ou adresse introuvable. */
export async function passLocations(program: Program, business: Business | undefined) {
  const { enabled, message } = nearbySettings(program);
  if (!enabled || !business) return {};
  const point = await geocode(business);
  if (!point) return {};
  const relevantText = message.replaceAll("{location}", business.name).slice(0, 156);
  return { locations: [{ ...point, relevantText }] };
}
