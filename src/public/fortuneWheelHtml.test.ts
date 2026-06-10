import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";

describe("public/fortune-wheel.html", () => {
  it("appelle l'Edge Function log-spin (et plus play)", () => {
    const filePath = path.resolve(process.cwd(), "public", "fortune-wheel.html");
    const html = readFileSync(filePath, "utf-8");

    expect(html).toContain("/functions/v1/log-spin");
    expect(html).not.toContain("/functions/v1/play");
  });

  it("envoie les champs player attendus (fullName/phone)", () => {
    const filePath = path.resolve(process.cwd(), "public", "fortune-wheel.html");
    const html = readFileSync(filePath, "utf-8");

    expect(html).toContain("fullName");
    expect(html).toContain("phone");
    expect(html).toContain("externalId");
  });
});
