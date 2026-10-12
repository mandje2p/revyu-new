import { API_BASE_URL, getStoredToken } from "./apiClient";

export type FlyerSupport = "interior" | "exterior";
export type FlyerDesignId = "interior_landscape" | "interior_portrait" | "exterior_centered" | "exterior_landscape";

export const FREE_INTERIOR_QUANTITY = 30;
export const MAX_FLYER_QUANTITY = 1000;

export const SUPPORTS: Record<FlyerSupport, { title: string; material: string; description: string; quantityLabel: string }> = {
  interior: {
    title: "Intérieur",
    material: "Socle en bois + carte imprimée",
    description: "À poser sur le comptoir ou les tables. 30 exemplaires offerts.",
    quantityLabel: "socles bois avec carte",
  },
  exterior: {
    title: "Extérieur",
    material: "Plaque aluminium gravée",
    description: "Résiste aux intempéries, à fixer en vitrine ou en façade.",
    quantityLabel: "plaques aluminium",
  },
};

export const DESIGNS: Record<FlyerSupport, Array<{ id: FlyerDesignId; name: string; hint: string }>> = {
  interior: [
    { id: "interior_landscape", name: "Carte paysage", hint: "Format carte de visite 85 × 55 mm, QR code à droite" },
    { id: "interior_portrait", name: "Carte portrait", hint: "Format carte de visite 55 × 85 mm, QR code en bas" },
  ],
  exterior: [
    { id: "exterior_centered", name: "Centré", hint: "Format portrait, logo au-dessus du QR code" },
    { id: "exterior_landscape", name: "Paysage", hint: "QR code à gauche, logo et texte à droite" },
  ],
};

export const designName = (id: string) =>
  Object.values(DESIGNS)
    .flat()
    .find((design) => design.id === id)?.name ?? id;

export type FlyerOrder = {
  id: string;
  support: FlyerSupport;
  design: FlyerDesignId;
  quantity: number;
  free_quantity: number;
  delivery_address: string;
  status: string;
  created_at?: string;
  status_updated_at?: string | null;
};

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${getStoredToken() ?? ""}` },
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(typeof payload?.error === "string" ? payload.error : `Erreur ${response.status}`);
  return payload as T;
}

export async function fetchFlyerOrders(): Promise<FlyerOrder[]> {
  const { orders } = await request<{ orders: FlyerOrder[] }>("/api/flyer-orders");
  return orders ?? [];
}

export function createFlyerOrder(input: {
  support: FlyerSupport;
  design: FlyerDesignId;
  quantity: number;
  deliveryAddress: string;
  contactPhone: string;
  playUrl: string;
  logoDataUrl: string | null;
}): Promise<{ order: FlyerOrder }> {
  return request("/api/flyer-orders", { method: "POST", body: JSON.stringify(input) });
}
