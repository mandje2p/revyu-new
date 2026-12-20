import { afterEach, describe, expect, it, vi } from "vitest";
import type { Business, Program } from "./members.js";
import { hasNearbySlots, nearbySettings, passLocations } from "./nearby.js";

const program = { id: "p1", name: "Carte", type: "Tampons" } as unknown as Program;
const shop = (address: string): Business => ({ id: "b1", name: "Club Café", category: "Café", address, city: "Paris", country: "France" });
const answer = (type: string, score: number) =>
  vi.fn(async () => new Response(JSON.stringify({ features: [{ geometry: { coordinates: [2.36, 48.85] }, properties: { type, score } }] })));

afterEach(() => vi.unstubAllGlobals());

describe("Nina Fidélité : « À proximité » sur la carte Wallet", () => {
  it("met le lieu du commerce et le message sur la carte", async () => {
    vi.stubGlobal("fetch", answer("housenumber", 0.97));
    const p = { ...program, automations: { nearby: { enabled: true, message: "Coucou de {location} ☕" } } } as unknown as Program;
    expect(await passLocations(p, shop("10 rue de Rivoli, 75004 Paris"))).toEqual({ locations: [{ latitude: 48.85, longitude: 2.36, relevantText: "Coucou de Club Café ☕" }], maxDistance: 100 });
  });

  it("rien quand « À proximité » est désactivé", async () => {
    const fetch = answer("housenumber", 0.97);
    vi.stubGlobal("fetch", fetch);
    const p = { ...program, automations: { nearby: { enabled: false } } } as unknown as Program;
    expect(await passLocations(p, shop("11 rue de Rivoli, 75004 Paris"))).toEqual({});
    expect(fetch).not.toHaveBeenCalled();
  });

  it("rien quand l'adresse n'est trouvée qu'à la ville près", async () => {
    vi.stubGlobal("fetch", answer("municipality", 0.6));
    expect(await passLocations(program, shop("Allée H 15, 75004 Paris"))).toEqual({});
  });
});

describe("Nina Fidélité : message « À proximité » selon l'heure", () => {
  const withSlots = {
    ...program,
    automations: {
      nearby: {
        enabled: true,
        message: "Message par défaut",
        slots: [
          { from: "09:00", to: "12:00", message: "Bonjour ☕" },
          { from: "12:00", to: "15:00", message: "Bon appétit 🥪" },
        ],
      },
    },
  } as unknown as Program;

  it("prend le créneau en cours, à l'heure de Paris", () => {
    // 10 h 30 UTC en décembre = 11 h 30 à Paris ; 11 h 30 UTC = 12 h 30 à Paris.
    expect(nearbySettings(withSlots, new Date("2026-12-03T10:30:00Z")).message).toBe("Bonjour ☕");
    expect(nearbySettings(withSlots, new Date("2026-12-03T11:30:00Z")).message).toBe("Bon appétit 🥪");
  });

  it("hors des créneaux, le message par défaut", () => {
    expect(nearbySettings(withSlots, new Date("2026-12-03T19:00:00Z")).message).toBe("Message par défaut");
  });

  it("le message de la carte suit le créneau", async () => {
    vi.stubGlobal("fetch", answer("housenumber", 0.97));
    const out = await passLocations(withSlots, shop("12 rue de Rivoli, 75004 Paris"), new Date("2026-12-03T08:15:00Z"));
    expect(out.locations?.[0].relevantText).toBe("Bonjour ☕");
  });

  it("repère les programmes dont la carte change avec l'heure", () => {
    expect(hasNearbySlots([withSlots])).toBe(true);
    expect(hasNearbySlots([program])).toBe(false);
  });
});

describe("Nina Fidélité : « À proximité » garde la dernière position connue", () => {
  const on = { ...program, automations: { nearby: { enabled: true, message: "Coucou" } } } as unknown as Program;
  const withGeo = (address: string, forAddress = `${address}`): Business => ({ ...shop(address), geo: { latitude: 50.4, longitude: 2.99, forAddress } });

  it("reprend la position enregistrée quand le service d'adresses est en panne", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("", { status: 503 })));
    expect(await passLocations(on, withGeo("1 rue de la Panne, 75001 Paris"))).toEqual({ locations: [{ latitude: 50.4, longitude: 2.99, relevantText: "Coucou" }], maxDistance: 100 });
  });

  it("reprend la position enregistrée quand le service ne répond pas (délai dépassé)", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Promise.reject(new DOMException("timeout", "TimeoutError"))));
    const r = await passLocations(on, withGeo("2 rue de la Lenteur, 75001 Paris"));
    expect(r).toMatchObject({ locations: [{ latitude: 50.4, longitude: 2.99 }] });
  });

  it("ignore une position enregistrée pour une ancienne adresse", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("", { status: 503 })));
    expect(await passLocations(on, withGeo("3 rue Nouvelle, 75001 Paris", "8 rue Ancienne, 75001 Paris"))).toEqual({});
  });

  it("enregistre une position nouvelle, mais pas celle déjà connue", async () => {
    vi.stubGlobal("fetch", answer("housenumber", 0.97));
    const remember = vi.fn(async () => undefined);
    await passLocations(on, shop("4 rue Neuve, 75001 Paris"), new Date(), remember);
    expect(remember).toHaveBeenCalledWith({ latitude: 48.85, longitude: 2.36, forAddress: "4 rue Neuve, 75001 Paris" });
    remember.mockClear();
    const known: Business = { ...shop("4 rue Neuve, 75001 Paris"), geo: { latitude: 48.85, longitude: 2.36, forAddress: "4 rue Neuve, 75001 Paris" } };
    await passLocations(on, known, new Date(), remember);
    expect(remember).not.toHaveBeenCalled();
  });

  it("un échec d'enregistrement n'empêche pas la carte", async () => {
    vi.stubGlobal("fetch", answer("housenumber", 0.97));
    const r = await passLocations(on, shop("5 rue Fragile, 75001 Paris"), new Date(), async () => Promise.reject(new Error("MySQL")));
    expect(r).toMatchObject({ locations: [{ latitude: 48.85, longitude: 2.36 }] });
  });
});
