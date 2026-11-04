import { describe, expect, it } from "vitest";
import { placement } from "./logo-cropper";

describe("Nina Fidélité : recadrage du logo", () => {
  it("contient l'image au zoom 1, centrée", () => {
    // Logo carré dans le cadre Apple (480 × 150) : il prend toute la hauteur, centré.
    expect(placement(200, 200, 480, 150, { x: 0, y: 0, zoom: 1 })).toEqual({ left: 165, top: 0, width: 150, height: 150 });
  });

  it("zoome autour du centre et déplace en fraction du cadre", () => {
    expect(placement(200, 200, 480, 150, { x: 0, y: 0, zoom: 2 })).toEqual({ left: 90, top: -75, width: 300, height: 300 });
    expect(placement(200, 200, 480, 150, { x: 0.25, y: -0.5, zoom: 1 })).toEqual({ left: 285, top: -75, width: 150, height: 150 });
  });

  it("donne le même cadrage à l'écran et dans l'image finale, quelle que soit la taille", () => {
    const crop = { x: 0.1, y: 0.2, zoom: 1.5 };
    const screen = placement(800, 300, 300, 93.75, crop);
    const output = placement(800, 300, 480, 150, crop);
    const ratio = 480 / 300;
    expect(output.left).toBeCloseTo(screen.left * ratio);
    expect(output.top).toBeCloseTo(screen.top * ratio);
    expect(output.width).toBeCloseTo(screen.width * ratio);
  });
});
