import { describe, expect, it } from "vitest";
import { hasDueNotification, isFor, latestNotification } from "./wallet.js";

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

  it("deux notifications identiques à la suite restent différentes pour Wallet (rang qui change)", () => {
    const n = (id: string) => ({ id, title: "☕ Une pause s'impose", message: "On vous attend", programId: "p1", target: "all", status: "sent" });
    const one = latestNotification({ notifications: [n("a")] } as never, member, program);
    const two = latestNotification({ notifications: [n("b"), n("a")] } as never, member, program);
    expect(one?.message).toBe(two?.message);
    expect((one?.rank ?? 0) % 2).not.toBe((two?.rank ?? 0) % 2);
  });
});

describe("Nina Fidélité : notification envoyée à une catégorie", () => {
  it("seuls les clients de la catégorie (au moment de l'envoi) la reçoivent", () => {
    const n = { id: "n1", title: "Vous nous manquez", message: "Un café offert", target: "segment", recipients: ["m1", "m3"], status: "sent" };
    expect(isFor(n, "m1")).toBe(true);
    expect(isFor(n, "m2")).toBe(false);
    expect(isFor({ ...n, target: "all" }, "m2")).toBe(true);
    expect(isFor({ ...n, target: "segment", recipients: undefined }, "m1")).toBe(false);
  });
});
