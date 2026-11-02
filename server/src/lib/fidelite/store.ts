import { randomBytes } from "crypto";
import { query, queryOne, type SqlWriteResult } from "../db.js";
import { businessNameOf } from "../gainDelivery.js";
import type { FideliteData, Member, Program } from "./members.js";

// Données de Nina Fidélité : un document JSON par compte Nina (table fidelite_docs), comme le fichier
// data/nina.json du projet d'origine. Chaque enregistrement augmente `rev` ; un enregistrement fait
// à partir d'une révision dépassée est refusé (409) et le navigateur rejoue sa modification par-dessus.
// fidelite_refs relie les programmes (passId) et les clients (id) à leur compte, pour les pages publiques.

export type Doc = { rev: number; data: FideliteData | null };

type DocRow = { rev: number; data: string };

function parse(row: DocRow | null): Doc {
  if (!row) return { rev: 0, data: null };
  try {
    return { rev: row.rev, data: JSON.parse(row.data) as FideliteData };
  } catch {
    return { rev: row.rev, data: null };
  }
}

export async function readDoc(orgId: string): Promise<Doc> {
  return parse((await queryOne("SELECT rev, data FROM fidelite_docs WHERE org_id = ?", [orgId])) as DocRow | null);
}

/** Rattache les programmes et les clients du document à leur compte (le premier compte qui les déclare les garde). */
async function reindex(orgId: string, data: FideliteData) {
  const refs = [
    ...(data.programs ?? []).filter((p) => p.passId).map((p) => `p:${p.passId}`),
    ...(data.members ?? []).filter((m) => m.id).map((m) => `m:${m.id}`),
  ];
  await query("DELETE FROM fidelite_refs WHERE org_id = ?", [orgId]);
  for (let i = 0; i < refs.length; i += 500) {
    const chunk = refs.slice(i, i + 500);
    await query(`INSERT IGNORE INTO fidelite_refs (ref, org_id) VALUES ${chunk.map(() => "(?, ?)").join(", ")}`, chunk.flatMap((ref) => [ref, orgId]));
  }
}

/** Enregistre le document s'il part de la dernière révision ; sinon renvoie la dernière version (ok: false). */
export async function writeDoc(orgId: string, data: FideliteData, baseRev: number): Promise<Doc & { ok: boolean }> {
  const json = JSON.stringify(data);
  const result =
    baseRev === 0
      ? await query<SqlWriteResult>("INSERT IGNORE INTO fidelite_docs (org_id, rev, data) VALUES (?, 1, ?)", [orgId, json])
      : await query<SqlWriteResult>("UPDATE fidelite_docs SET rev = rev + 1, data = ? WHERE org_id = ? AND rev = ?", [json, orgId, baseRev]);
  if (result.affectedRows !== 1) return { ...(await readDoc(orgId)), ok: false };
  await reindex(orgId, data);
  return { rev: baseRev + 1, data, ok: true };
}

/** Applique une modification à la dernière version et l'enregistre (écritures du serveur : inscriptions). */
export async function updateDoc(orgId: string, change: (data: FideliteData) => FideliteData): Promise<Doc> {
  for (let attempt = 0; attempt < 5; attempt++) {
    const current = await readDoc(orgId);
    if (!current.data) throw new Error("Aucune donnée");
    const saved = await writeDoc(orgId, change(current.data), current.rev);
    if (saved.ok) return saved;
  }
  throw new Error("Trop de modifications simultanées, réessayez.");
}

/** Compte qui possède un programme (passId) ou un client (id de membre). */
export async function orgOfRef(ref: string): Promise<string | null> {
  const row = (await queryOne("SELECT org_id FROM fidelite_refs WHERE ref = ?", [ref])) as { org_id: string } | null;
  return row?.org_id ?? null;
}

export const newPassId = () => randomBytes(4).toString("hex").toUpperCase();

/**
 * Document de départ d'un compte : son commerce (nom de la page Entreprise de Nina), un programme
 * à tampons prêt à distribuer et aucun client. Pas de données d'exemple.
 */
export async function initialData(orgId: string, owner: { firstName: string; email: string }): Promise<FideliteData> {
  const name = (await businessNameOf(orgId)) ?? "Mon commerce";
  const program: Program = {
    id: "p1",
    name: "Carte de fidélité",
    type: "Tampons",
    status: "Actif",
    passId: newPassId(),
    description: `Carte de fidélité ${name}`,
    hours: "",
    stampsGoal: 10,
    businessId: "b1",
  };
  return {
    businesses: [{ id: "b1", name, category: "Commerce", address: "", city: "", country: "France" }],
    programs: [program],
    members: [] as Member[],
    notifications: [],
    events: [],
    selectedBusinessId: "b1",
    selectedProgramId: "p1",
    promos: [],
    team: [],
    owner,
    seenActivity: 0,
  };
}

/** Document du compte, créé au premier passage. */
export async function readOrCreateDoc(orgId: string, owner: { firstName: string; email: string }): Promise<Doc> {
  const doc = await readDoc(orgId);
  if (doc.data) return doc;
  await writeDoc(orgId, await initialData(orgId, owner), 0);
  return readDoc(orgId);
}

// Petit limiteur en mémoire (par IP) pour les routes publiques.
const hits = new Map<string, number[]>();
export function tooMany(key: string, max: number, windowMs: number) {
  const now = Date.now();
  const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  recent.push(now);
  hits.set(key, recent);
  return recent.length > max;
}
