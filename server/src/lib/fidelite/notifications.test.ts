import { describe, expect, it } from "vitest";
import { hasDueNotification, latestNotification } from "./wallet.js";

const program = { id: "p1" } as never;
const member = { id: "m1" } as never;
const at = (minutes: number) => new Date(Date.now() + minutes * 60_000).toISOString();
const data = (status: string, scheduledAt?: string) =>
  ({ notifications: [{ id: "n1", title: "Points doublés", message: "Du 3 au 4 déc.", programId: "p1", target: "all", status, scheduledAt }] }) as never;

describe("Nina Fidélité : notification d'un événement programmé", () => {
  it("attend son heure : rien sur la carte avant le début", () => {
    expect(latestNotification(data("scheduled", at(60)), member, program)).toBeNull();
    expect(hasDueNotification(data("scheduled", at(60)))).toBe(false);
  });

  it("part dès que l'heure est passée, même sans tâche planifiée", () => {
    expect(latestNotification(data("scheduled", at(-1)), member, program)?.id).toBe("n1");
    expect(hasDueNotification(data("scheduled", at(-1)))).toBe(true);
  });

  it("une notification envoyée tout de suite reste visible", () => {
    expect(latestNotification(data("sent"), member, program)?.id).toBe("n1");
    expect(hasDueNotification(data("sent"))).toBe(false);
  });
});
