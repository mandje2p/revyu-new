import { describe, expect, it } from "vitest";
import { balanceProbabilities, fillLastTo100 } from "./probabilities";

const rows = (...values: number[]) => values.map((probability, index) => ({ id: String(index), probability }));
const values = (list: { probability: number }[]) => list.map((row) => row.probability);

describe("balanceProbabilities", () => {
  it("complète le dernier gain : 90 puis 6 → le dernier passe à 4", () => {
    const step1 = balanceProbabilities(rows(34, 33, 33), 0, 90);
    expect(values(step1)).toEqual([90, 10, 0]);
    expect(values(balanceProbabilities(step1, 1, 6))).toEqual([90, 6, 4]);
  });

  it("ne dépasse jamais 100 % : la valeur saisie est plafonnée à ce qui reste", () => {
    expect(values(balanceProbabilities(rows(90, 5, 5), 1, 50))).toEqual([90, 10, 0]);
  });

  it("modifier le dernier gain ajuste l'avant-dernier", () => {
    expect(values(balanceProbabilities(rows(50, 30, 20), 2, 40))).toEqual([50, 10, 40]);
  });

  it("un seul gain vaut toujours 100 %", () => {
    expect(values(balanceProbabilities(rows(40), 0, 10))).toEqual([100]);
  });
});

describe("fillLastTo100", () => {
  it("le dernier gain complète après suppression", () => {
    expect(values(fillLastTo100(rows(60, 10)))).toEqual([60, 40]);
  });
});
