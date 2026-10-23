type WithProbability = { probability: number };

const round2 = (value: number) => Math.round(value * 100) / 100;
const valueOf = (row: WithProbability) => (Number.isFinite(row.probability) ? row.probability : 0);

/**
 * Saisie d'une probabilité de gain : le total reste à 100 % sans jamais le dépasser.
 * Les gains au-dessus de celui modifié ne bougent pas ; ceux en dessous gardent leur valeur
 * tant qu'il reste de la place et le dernier complète (90, puis 6 → le dernier passe à 4).
 * Si c'est le dernier gain qu'on modifie, l'avant-dernier s'ajuste.
 */
export function balanceProbabilities<T extends WithProbability>(rows: T[], editedIndex: number, value: number): T[] {
  if (editedIndex < 0 || editedIndex >= rows.length) return rows;
  if (rows.length === 1) return rows.map((row) => ({ ...row, probability: 100 }));
  const typed = Math.max(Number.isFinite(value) ? value : 0, 0);

  if (editedIndex === rows.length - 1) {
    const fixedTotal = rows.slice(0, -2).reduce((sum, row) => sum + valueOf(row), 0);
    const available = Math.max(0, round2(100 - fixedTotal));
    const edited = round2(Math.min(typed, available));
    return rows.map((row, index) =>
      index === editedIndex ? { ...row, probability: edited } : index === rows.length - 2 ? { ...row, probability: round2(available - edited) } : row,
    );
  }

  const before = rows.slice(0, editedIndex).reduce((sum, row) => sum + valueOf(row), 0);
  const edited = round2(Math.min(typed, Math.max(0, 100 - before)));
  let remaining = round2(100 - before - edited);
  return rows.map((row, index) => {
    if (index < editedIndex) return row;
    if (index === editedIndex) return { ...row, probability: edited };
    if (index === rows.length - 1) return { ...row, probability: Math.max(0, round2(remaining)) };
    const kept = round2(Math.min(valueOf(row), remaining));
    remaining = round2(remaining - kept);
    return { ...row, probability: kept };
  });
}

/** Après un ajout ou une suppression : le dernier gain complète jusqu'à 100 %. */
export function fillLastTo100<T extends WithProbability>(rows: T[]): T[] {
  if (rows.length === 0) return rows;
  const othersTotal = rows.slice(0, -1).reduce((sum, row) => sum + valueOf(row), 0);
  return rows.map((row, index) => (index === rows.length - 1 ? { ...row, probability: Math.max(0, round2(100 - othersTotal)) } : row));
}
