import { describe, expect, it } from "vitest";
import { DEFAULT_DESIGN, buildMember, memberCode, type ActivityEvent, type FideliteData, type Member, type Program, type ProgramType } from "./members.js";
import { applyScan, cardView, findByCode, invitationEmail, ScanRefused } from "./staff.js";

const program = (type: ProgramType, stampsGoal: number, design: Partial<Program["design"]> = {}): Program => ({
  id: "p1",
  name: "Carte",
  type,
  status: "Actif",
  passId: "ABC",
  description: "",
  hours: "",
  stampsGoal,
  businessId: "b1",
  design: { ...DEFAULT_DESIGN, vip: { enabled: false, visits: 20, perk: "none" }, ...design },
});
const client = (over: Partial<Member> = {}) => ({ ...buildMember({ firstName: "Julie", lastName: "Martin", email: "julie@example.com", programId: "p1" }), ...over });
const visits = (memberId: string, n: number): ActivityEvent[] => Array.from({ length: n }, (_, i) => ({ id: `v${i}`, memberId, kind: "visit", at: "2026-01-01T00:00:00.000Z" }));
const doc = (p: Program, members: Member[], events: ActivityEvent[] = []): FideliteData => ({ programs: [p], members, events });
const refused = (run: () => unknown) => expect(run).toThrow(ScanRefused);

describe("Nina Fidélité : scans d'un serveur", () => {
  it("ajoute un tampon au nom du serveur", () => {
    const m = client();
    const { data } = applyScan(doc(program("Tampons", 10), [m]), m.id, { kind: "stamp" }, "Léa");
    expect(data.events).toHaveLength(1);
    expect(data.events![0]).toMatchObject({ memberId: m.id, kind: "visit", by: "Léa" });
  });

  it("ne touche pas au nom déjà posé sur les anciens passages", () => {
    const m = client();
    const old: ActivityEvent = { id: "old", memberId: m.id, kind: "visit", at: "2026-01-01T00:00:00.000Z", by: "Tom" };
    const { data } = applyScan(doc(program("Tampons", 10), [m], [old]), m.id, { kind: "stamp" }, "Léa");
    expect(data.events!.map((e) => e.by)).toEqual(["Tom", "Léa"]);
  });

  it("refuse une récompense tant que la carte n'est pas pleine", () => {
    const m = client();
    refused(() => applyScan(doc(program("Tampons", 10), [m], visits(m.id, 9)), m.id, { kind: "reward" }, "Léa"));
    const { data } = applyScan(doc(program("Tampons", 10), [m], visits(m.id, 10)), m.id, { kind: "reward" }, "Léa");
    expect(data.events!.at(-1)).toMatchObject({ kind: "reward" });
  });

  it("donne le bonus de parrainage une seule fois, au premier passage", () => {
    const sponsor = client({ id: "sponsor" });
    const friend = client({ id: "friend", referredBy: "sponsor" });
    const p = program("Tampons", 10, { referral: true, referrerReward: 2, refereeReward: 1 });
    const first = applyScan(doc(p, [sponsor, friend]), "friend", { kind: "stamp" }, "Léa").data;
    expect(first.events!.filter((e) => e.kind === "bonus" && e.memberId === "sponsor")).toHaveLength(2);
    expect(first.events!.filter((e) => e.kind === "bonus" && e.memberId === "friend")).toHaveLength(1);
    const second = applyScan(first, "friend", { kind: "stamp" }, "Léa").data;
    expect(second.events!.filter((e) => e.kind === "bonus")).toHaveLength(3);
  });

  it("double le tampon d'un VIP « tampons doublés »", () => {
    const m = client();
    const p = program("Tampons", 10, { vip: { enabled: true, visits: 2, perk: "double" } });
    const { data } = applyScan(doc(p, [m], visits(m.id, 2)), m.id, { kind: "stamp" }, "Léa");
    expect(data.events!.filter((e) => e.kind === "bonus")).toHaveLength(1);
  });

  it("crédite le cashback d'un achat et ne dépense pas plus que la cagnotte", () => {
    const m = client();
    const p = program("Cashback", 5);
    const bought = applyScan(doc(p, [m]), m.id, { kind: "purchase", amount: 2000 }, "Léa").data;
    expect(bought.events![0]).toMatchObject({ amount: 2000, credit: 100 });
    const spent = applyScan(bought, m.id, { kind: "spend", amount: 5000 }, "Léa").data;
    expect(spent.events!.at(-1)).toMatchObject({ kind: "reward", credit: 100 });
    refused(() => applyScan(spent, m.id, { kind: "spend", amount: 100 }, "Léa"));
  });

  it("échange un cadeau seulement avec assez de points", () => {
    const m = client();
    const p = program("Points", 100, { pointRewards: [{ id: "r1", name: "Café", cost: 100 }] });
    refused(() => applyScan(doc(p, [m]), m.id, { kind: "gift", rewardId: "r1" }, "Léa"));
    const bought = applyScan(doc(p, [m]), m.id, { kind: "purchase", amount: 1000 }, "Léa").data;
    expect(bought.events![0].credit).toBe(100);
    expect(applyScan(bought, m.id, { kind: "gift", rewardId: "r1" }, "Léa").data.events!.at(-1)).toMatchObject({ credit: 100, label: "Café" });
  });

  it("applique le taux d'une carte Réduction", () => {
    const m = client();
    const { data, message } = applyScan(doc(program("Réduction", 10), [m]), m.id, { kind: "discount", amount: 5000 }, "Léa");
    expect(data.events![0]).toMatchObject({ amount: 5000, discount: 500 });
    expect(message).toContain("45,00");
  });

  it("refuse les montants invalides, les actions d'un autre type de carte et un programme en pause", () => {
    const m = client();
    for (const amount of [0, -5, 1.5, 2_000_000]) refused(() => applyScan(doc(program("Cashback", 5), [m]), m.id, { kind: "purchase", amount }, "Léa"));
    refused(() => applyScan(doc(program("Cashback", 5), [m]), m.id, { kind: "stamp" }, "Léa"));
    refused(() => applyScan(doc({ ...program("Tampons", 10), status: "En pause" }, [m]), m.id, { kind: "stamp" }, "Léa"));
    refused(() => applyScan(doc(program("Tampons", 10), [m]), "inconnu", { kind: "stamp" }, "Léa"));
  });

  it("ne montre jamais l'e-mail ni le jeton Wallet du client au serveur", () => {
    const m = client();
    const data = doc(program("Tampons", 10), [m]);
    const text = JSON.stringify(cardView(data, m));
    expect(text).not.toContain("julie@example.com");
    expect(text).not.toContain(m.walletToken!);
  });

  it("retrouve un client par le code de sa carte, en minuscules aussi", () => {
    const m = client();
    const data = doc(program("Tampons", 10), [m]);
    expect(findByCode(data, memberCode(m).toLowerCase())?.id).toBe(m.id);
    expect(findByCode(data, "XX-0000")).toBeNull();
  });
});

describe("Nina Fidélité : e-mail d'invitation d'un serveur", () => {
  it("contient le commerce, le prénom et le lien, en texte et en HTML", () => {
    const mail = invitationEmail("Le Petit Comptoir", "Léa", "https://ninaapp.co/fidelite/serveur#invitation=abc");
    expect(mail.subject).toBe("Le Petit Comptoir vous invite sur le scanner Nina");
    expect(mail.text).toContain("Bonjour Léa,");
    expect(mail.text).toContain("https://ninaapp.co/fidelite/serveur#invitation=abc");
    expect(mail.html).toContain('href="https://ninaapp.co/fidelite/serveur#invitation=abc"');
  });

  it("échappe le HTML venu du commerce ou du prénom", () => {
    const mail = invitationEmail("<b>Shop</b>", "<script>", "https://x.test/l");
    expect(mail.html).not.toContain("<script>");
    expect(mail.html).toContain("&lt;b&gt;Shop&lt;/b&gt;");
  });

  it("dit simplement « Bonjour, » sans prénom", () => {
    expect(invitationEmail("Shop", "", "https://x.test/l").text.startsWith("Bonjour,")).toBe(true);
  });
});
