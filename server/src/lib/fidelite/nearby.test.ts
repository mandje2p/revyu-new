import { afterEach, describe, expect, it, vi } from "vitest";
import type { Business, Program } from "./members.js";
import { passLocations } from "./nearby.js";

const program = { id: "p1", name: "Carte", type: "Tampons" } as unknown as Program;
const shop = (address: string): Business => ({ id: "b1", name: "Club Café", category: "Café", address, city: "Paris", country: "France" });
const answer = (type: string, score: number) =>
  vi.fn(async () => new Response(JSON.stringify({ features: [{ geometry: { coordinates: [2.36, 48.85] }, properties: { type, score } }] })));

afterEach(() => vi.unstubAllGlobals());

describe("Nina Fidélité : « À proximité » sur la carte Wallet", () => {
  it("met le lieu du commerce et le message sur la carte", async () => {
    vi.stubGlobal("fetch", answer("housenumber", 0.97));
    const p = { ...program, automations: { nearby: { enabled: true, message: "Coucou de {location} ☕" } } } as unknown as Program;
    expect(await passLocations(p, shop("10 rue de Rivoli, 75004 Paris"))).toEqual({ locations: [{ latitude: 48.85, longitude: 2.36, relevantText: "Coucou de Club Café ☕" }] });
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
