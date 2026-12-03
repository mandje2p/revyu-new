/**
 * Lieu du commerce pour « À proximité » : mêmes règles que la carte Wallet
 * (server/src/lib/fidelite/nearby.ts) — Base Adresse Nationale, adresse précise seulement.
 */
export type Place = { label: string; latitude: number; longitude: number };
type Address = { address: string; city: string; country: string };

export function addressQuery(b: Address) {
  const address = (b.address ?? "").replace(/,?\s*france\s*$/i, "").trim();
  const city = (b.city ?? "").trim();
  return address.toLowerCase().includes(city.toLowerCase()) ? address : `${address} ${city}`.trim();
}

/** null : introuvable (ou seulement la ville) ; undefined : pas en France, ou service injoignable. */
export async function findPlace(b: Address): Promise<Place | null | undefined> {
  const country = (b.country ?? "").trim().toLowerCase();
  const q = addressQuery(b);
  if (country && !["france", "fr"].includes(country)) return undefined;
  if (q.length < 3) return null;
  try {
    const res = await fetch(`https://api-adresse.data.gouv.fr/search/?limit=1&q=${encodeURIComponent(q)}`);
    if (!res.ok) return undefined;
    const json = (await res.json()) as { features?: { geometry?: { coordinates?: [number, number] }; properties?: { score?: number; type?: string; label?: string } }[] };
    const f = json.features?.[0];
    const c = f?.geometry?.coordinates;
    const precise = ["housenumber", "street", "locality"].includes(f?.properties?.type ?? "") && (f?.properties?.score ?? 0) >= 0.5;
    return c && precise ? { label: f?.properties?.label ?? q, longitude: c[0], latitude: c[1] } : null;
  } catch {
    return undefined;
  }
}
